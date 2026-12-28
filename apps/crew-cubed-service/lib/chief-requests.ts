// The changes Chief asked for and an admin answers (docs/crew-cubed/designs/chief-approvals.md). Chief's door files a
// request and reads its outcome; only `answerRequest`, behind an admin's own hub session, makes the change.
import { createHash, randomBytes } from 'node:crypto'
import { CHIEF_REQUEST_STATES, chiefRequestRowSchema, type AnsweredChiefRequest, type ChiefRequest, type ChiefRequestState } from '@rerun/contracts'
import { z } from 'zod'

import { CHIEF_CHANGES, NEXT_CHANGES, type Change, type ChangeContext, type ChangeKind, type Prepared } from './chief-changes.js'
import { isCrewChange } from './chief-crew-changes.js'
import { ChiefRefusal, refusalOf } from './chief-errors.js'
import { clearlyRefused, PartlyMade } from './chief-partly.js'
import { countRequest } from './chief-limits.js'
import { ServiceError } from './errors.js'
import { HubBusy, HubFailed, type ApprovedCall } from './hub.js'
import { namesIn, preparedAtHome, sayAtHome } from './home-says.js'
import type { Person } from './person.js'
import type { Redis } from './redis.js'

const REQUEST_LIFE_SECONDS = 24 * 60 * 60
// Shown only to the admin they are about, beside something of theirs (lib/chief-questions.ts). Answered soon or not at all, and
// Chief cannot see whether anybody sees one, so few may stand at once.
export const PERSONAL_KINDS = ['answerQuestion', 'answerApproval', 'archiveChats'] as const
export type PersonalKind = (typeof PERSONAL_KINDS)[number]
const isPersonal = (kind: string): kind is PersonalKind => (PERSONAL_KINDS as readonly string[]).includes(kind)
export const ANSWER_LIFE_SECONDS = 2 * 60 * 60
export const ANSWERS_MAX = 3
const lifeOf = (kind: string) => (isPersonal(kind) ? ANSWER_LIFE_SECONDS : REQUEST_LIFE_SECONDS)
const KEPT_SECONDS = 48 * 60 * 60
// The weekly Crew Coach asks what became of last week's rules.
const COACHED_KEPT_SECONDS = 9 * 24 * 60 * 60
const keptOf = (kind: string) => (kind === 'changeInstructions' ? COACHED_KEPT_SECONDS : KEPT_SECONDS)
const RUNNING_MAX_SECONDS = 5 * 60
// How long one without a clear answer stands for the same change asked again: time to look at the Dept.
const UNKNOWN_SECONDS = 10 * 60
export const WAITING_MAX = 10

const requestKey = (workspaceId: number) => `chiefreq:v1:${workspaceId}`

// Writes the new record only while the old one is still there word for word: of two answers, one wins.
const SWAP_SCRIPT = `if redis.call('HGET', KEYS[1], ARGV[1]) ~= ARGV[2] then return 0 end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[3])
return 1`

// Once answered, `input` and the card's rows are gone: what stays is the title and the outcome.
const recordSchema = z.object({
    kind: z.string(),
    title: z.string(),
    rows: z.array(chiefRequestRowSchema),
    note: z.string(),
    input: z.unknown(),
    fingerprint: z.string(),
    askedAt: z.number(),
    state: z.enum(CHIEF_REQUEST_STATES),
    answeredAt: z.number().optional(),
    text: z.string().optional(),
    // The id of the second card, once the first was approved.
    secondId: z.string().optional(),
})
type RequestRecord = z.infer<typeof recordSchema>
type Stored = { id: string; raw: string; record: RequestRecord }

export type RequestStore = {
    redis: Redis
    workspaceId: number
    nowSeconds: () => number
    // Requests asked before it are void: a link that leaked may have filed them.
    voidBefore: number
}

// A second try the same day: no card was shown for it.
export const ASKED_AND_DECLINED = 'An admin declined this same change less than a day ago, so they were not asked again. Nothing changed.'

export const OUTCOME_TEXTS = {
    waiting: 'It waits for an admin, who sees it in the Crew Cubed app on the phone and in the Crew Cubed desktop app.',
    running: 'An admin approved it and it is being made. Look again in a minute.',
    unknown: 'An admin approved it, but Crew Cubed got no clear answer. It may have happened: look at what is there before asking again.',
    declined: 'An admin declined it. Nothing changed. Do not ask for the same change again.',
    expired: 'Nobody answered it in time. Nothing changed.',
    changed: 'Something changed since this was asked, so nothing was done. Look again and ask again.',
} as const
export const WAITING_ANSWER = 'It is not sent yet. The card shows only to an admin this Crew Member waits on with one question, for two hours. If they see none, they answer in the chat of the Crew Member.'
export const WAITING_PERSONAL: Record<PersonalKind, string> = {
    answerQuestion: WAITING_ANSWER,
    answerApproval: 'It is not decided yet. The card shows only to an admin this Crew Member waits on with an approval, for two hours. If they see none, they answer in the chat of the Crew Member.',
    archiveChats: 'Nothing is archived yet. The card shows each admin their own old chats, for two hours. If they see none, they have no finished chat that old with this Crew Member.',
}
const TWICE = 'It asks for two approvals, on two cards. The first may be given already.'

function read(id: string, raw: unknown): Stored | null {
    if (typeof raw !== 'string') return null
    try {
        const record = recordSchema.safeParse(JSON.parse(raw))
        return record.success ? { id, raw, record: record.data } : null
    } catch {
        return null
    }
}

function stateOf(record: RequestRecord, store: Pick<RequestStore, 'nowSeconds' | 'voidBefore'>): ChiefRequestState {
    const now = store.nowSeconds()
    if (record.state === 'waiting' && (now >= record.askedAt + lifeOf(record.kind) || record.askedAt < store.voidBefore)) return 'expired'
    if (record.state === 'running' && now >= (record.answeredAt ?? 0) + RUNNING_MAX_SECONDS) return 'unknown'
    return record.state
}

const isOld = (record: RequestRecord, now: number): boolean => now >= (record.answeredAt ?? record.askedAt) + keptOf(record.kind)

const textOf = (record: RequestRecord, state: ChiefRequestState): string => (state === 'done' || state === 'failed' || (state === 'unknown' && record.text) ? (record.text ?? '') : state === 'waiting' && isPersonal(record.kind) ? WAITING_PERSONAL[record.kind] : state === 'waiting' && record.secondId ? `${OUTCOME_TEXTS.waiting} ${TWICE}` : OUTCOME_TEXTS[state])

async function all(store: RequestStore): Promise<Stored[]> {
    const flat = await store.redis(['HGETALL', requestKey(store.workspaceId)])
    if (!Array.isArray(flat)) return []
    const found: Stored[] = []
    for (let index = 0; index + 1 < flat.length; index += 2) {
        const stored = read(String(flat[index]), flat[index + 1])
        if (stored) found.push(stored)
    }
    return found.sort((a, b) => a.record.askedAt - b.record.askedAt)
}

async function one(store: RequestStore, id: string): Promise<Stored | null> {
    return read(id, await store.redis(['HGET', requestKey(store.workspaceId), id]))
}

async function swap(store: RequestStore, stored: Stored, next: Partial<RequestRecord>): Promise<Stored | null> {
    const record = { ...stored.record, ...next }
    const raw = JSON.stringify(record)
    return Number(await store.redis(['EVAL', SWAP_SCRIPT, 1, requestKey(store.workspaceId), stored.id, stored.raw, raw])) === 1 ? { id: stored.id, raw, record } : null
}

// --- Chief's side ----------------------------------------------------------------------------------------

export async function askFor(store: RequestStore, ctx: ChangeContext, kind: ChangeKind, input: unknown): Promise<string> {
    const change = CHIEF_CHANGES[kind]
    if (!change) throw new ChiefRefusal('unknownTool')
    const { confirmed: _, ...asked } = input as { confirmed?: unknown }
    const fingerprint = createHash('sha256').update(JSON.stringify([kind, Object.entries(asked).sort(([a], [b]) => a.localeCompare(b))])).digest('hex')
    const now = store.nowSeconds()
    const kept = await all(store)
    const same = kept.filter(({ record }) => record.fingerprint === fingerprint).map(stored => ({ id: stored.id, state: stateOf(stored.record, store), answeredAt: stored.record.answeredAt ?? 0 }))
    const open = same.find(({ state, answeredAt }) => state === 'waiting' || state === 'running' || (state === 'unknown' && now < answeredAt + UNKNOWN_SECONDS))
    if (open) return open.id
    // The same words may be about another question.
    if (!isPersonal(kind) && same.some(({ state, answeredAt }) => state === 'declined' && now < answeredAt + REQUEST_LIFE_SECONDS)) throw new ChiefRefusal('refused', ASKED_AND_DECLINED)
    const standing = kept.filter(({ record }) => stateOf(record, store) === 'waiting')
    if (isPersonal(kind) && standing.filter(({ record }) => isPersonal(record.kind)).length >= ANSWERS_MAX) throw new ChiefRefusal('refused', 'Several answers wait for an admin already. Ask them to answer those first.')
    if (standing.length >= WAITING_MAX) throw new ChiefRefusal('refused', 'Too many requests wait for an admin already. Ask them to answer those first.')

    const prepared: Prepared<unknown> = await prepareFor(change, ctx, asked)
    await countRequest(store.redis, store.workspaceId, new Date(now * 1000))
    const old = kept.filter(({ record }) => isOld(record, now)).map(({ id }) => id)
    if (old.length) await store.redis(['HDEL', requestKey(store.workspaceId), ...old])
    const id = randomBytes(16).toString('hex')
    const record: RequestRecord = { kind, ...prepared.card, input: prepared.input, fingerprint, askedAt: now, state: 'waiting' }
    await store.redis(['HSET', requestKey(store.workspaceId), id, JSON.stringify(record)])
    await store.redis(['EXPIRE', requestKey(store.workspaceId), COACHED_KEPT_SECONDS + REQUEST_LIFE_SECONDS])
    return id
}

export type Outcome = { title: string; state: ChiefRequestState; text: string }
const outcomeOf = (store: RequestStore, { record }: Stored): Outcome => {
    const state = stateOf(record, store)
    return { title: record.title, state, text: textOf(record, state) }
}

const settled = (state: ChiefRequestState) => state !== 'waiting' && state !== 'running'

// Holds Chief's call until an admin answered, or the time is up.
export async function outcomeWithin(store: RequestStore, id: string, until: number, clock: () => number, sleep: (ms: number) => Promise<void>): Promise<Outcome> {
    for (let looks = Math.floor((until - clock()) / POLL_MS); ; looks--) {
        const stored = await one(store, id)
        if (!stored) throw new ChiefRefusal('storeDown')
        const outcome = outcomeOf(store, stored)
        if (settled(outcome.state) || looks <= 0 || clock() + POLL_MS >= until) return outcome
        await sleep(POLL_MS)
    }
}
const POLL_MS = 1_500

export const outcomes = async (store: RequestStore): Promise<Outcome[]> => (await all(store)).filter(({ record }) => !isOld(record, store.nowSeconds())).map(stored => outcomeOf(store, stored))

// --- the admin's side ------------------------------------------------------------------------------------

// A second card is another one to the apps, so a second tap on the first answers nothing.
const shownId = ({ id, record }: Stored) => record.secondId ?? id
const cardOf = (stored: Stored): ChiefRequest => cardWith(shownId(stored), stored.record)
const cardWith = (id: string, record: RequestRecord): ChiefRequest => ({ id, kind: record.kind, title: record.title, rows: record.rows, note: record.note, askedAt: record.askedAt, expiresAt: record.askedAt + lifeOf(record.kind) })

export type Waiting = { requests: ChiefRequest[]; personal: boolean }

// The personal ones are not among them (lib/chief-questions.ts).
export async function waitingRequests(store: RequestStore): Promise<Waiting> {
    const kept = await all(store)
    // What ran out keeps its title only, as an answered one does.
    await Promise.all(kept.filter(({ record }) => record.input !== null && stateOf(record, store) === 'expired').map(stored => swap(store, stored, ANSWERED)))
    const waiting = kept.filter(({ record }) => stateOf(record, store) === 'waiting')
    return { requests: waiting.filter(({ record }) => !isPersonal(record.kind)).map(cardOf), personal: waiting.some(({ record }) => isPersonal(record.kind)) }
}

export async function waitingPersonal(store: RequestStore): Promise<{ request: ChiefRequest; kind: PersonalKind; input: unknown }[]> {
    return (await all(store)).flatMap(stored => (isPersonal(stored.record.kind) && stateOf(stored.record, store) === 'waiting' ? [{ request: cardOf(stored), kind: stored.record.kind, input: stored.record.input }] : []))
}

const gone = () => new ServiceError('requestGone', 'This request was already answered, or it ran out.')
const ANSWERED: Partial<RequestRecord> = { rows: [], note: '', input: null }

// Butler's cards say what a home calls things. A second look says it the same way, so a card still matches itself.
const prepareFor = async (change: Change<unknown>, ctx: ChangeContext, input: unknown): Promise<Prepared<unknown>> => {
    const prepared = await change.prepare(ctx, input)
    return ctx.personal ? preparedAtHome(prepared) : prepared
}

async function waiting(store: RequestStore, id: string): Promise<Stored> {
    const stored = (await all(store)).find(candidate => shownId(candidate) === id)
    if (!stored || stateOf(stored.record, store) !== 'waiting') throw gone()
    return stored
}

// Some changes tell somebody no; every other decline changes nothing.
export async function declineRequest(store: RequestStore, ctx: ChangeContext, person: Person, id: string): Promise<AnsweredChiefRequest> {
    const stored = await waiting(store, id)
    const { kind, input } = stored.record
    if (isPersonal(kind) && !person.shown) throw gone()
    let text = 'Declined. Nothing changed.'
    if (kind === 'answerApproval') {
        let prepared: Prepared<unknown> | null = null
        try {
            prepared = await prepareFor(CHIEF_CHANGES[kind] as Change<unknown>, ctx, input)
            text = (await prepared.declined?.(person)) ?? text
        } catch (err) {
            const answeredAlready = err instanceof ChiefRefusal ? err.code === 'refused' : clearlyRefused(err) && !(err instanceof HubBusy)
            if (!answeredAlready) throw new ServiceError('hubUnavailable', prepared ? 'Your workspace gave no clear answer. The no may have been sent: look in the chat of the Crew Member.' : 'Crew Cubed could not reach your workspace. Nothing changed. Try again in a minute.')
            text = 'Declined. It was answered already, or somebody else answers for it.'
        }
    }
    if (!(await swap(store, stored, { ...ANSWERED, state: 'declined', answeredAt: store.nowSeconds() }))) throw gone()
    return { state: 'declined', text }
}

// Why, when the hub gave a reason a person can act on.
const REASONS: Record<string, string> = {
    noFreeCoworkerSlot: 'There is no free Crew Member slot on the plan, so nothing changed. Switch another Crew Member off first.',
    templateSubscriptionEnded: 'This Crew Member came from a template whose subscription ended, so nothing changed.',
    alreadyMember: 'They are in this workspace already. Nothing changed.',
    seatLimit: 'There is no free place for another person on the plan. Nothing changed.',
    requestAlreadyAnswered: 'This question was answered already. Nothing was sent.',
    boxStillHoldsCoworkers: 'This Dept. still has Crew Members, so nothing changed.',
}
const refusedBecause = (err: unknown): string => (err instanceof ChiefRefusal ? err.message : ((err instanceof HubFailed && err.reason && REASONS[err.reason]) || 'Your workspace refused it, so nothing changed.'))

export async function approveRequest(store: RequestStore, ctx: ChangeContext, approved: ApprovedCall, person: Person, id: string): Promise<AnsweredChiefRequest> {
    const stored = await waiting(store, id)
    const change = CHIEF_CHANGES[stored.record.kind]
    if (!change || (isPersonal(stored.record.kind) && !person.shown)) throw gone()
    if (((stored.record.kind === 'setUp' || isCrewChange(stored.record.kind)) && !ctx.crewTools) || (NEXT_CHANGES.has(stored.record.kind) && !ctx.nextTools)) throw new ServiceError('servicePaused', 'This change is paused right now. Try again later.')
    const say = (text: string) => (ctx.personal ? sayAtHome(text, namesIn([stored.record.input, stored.record.rows.map(({ value }) => value)])) : text)
    const finish = async (from: Stored, state: 'done' | 'failed' | 'unknown', text: string): Promise<AnsweredChiefRequest> => {
        await swap(store, from, { ...ANSWERED, state, text, answeredAt: store.nowSeconds() })
        return { state, text }
    }

    const second = stored.record.secondId !== undefined
    let prepared: Prepared<unknown>
    try {
        prepared = await prepareFor(change, ctx, stored.record.input)
        if (!prepared.again || second) await ctx.reserve(typeof change.writeCalls === 'number' ? change.writeCalls : change.writeCalls(stored.record.input))
    } catch (err) {
        const refusal = refusalOf(err)
        if (refusal.code === 'refused') return finish(stored, 'failed', say(refusal.message))
        // The hub or the store did not answer: the request still waits, to be tapped again.
        throw new ServiceError('hubUnavailable', 'Crew Cubed could not reach your workspace. Nothing changed. Try again in a minute.')
    }
    const { title, rows, note } = stored.record
    const expected = second ? { ...prepared.card, ...prepared.again } : prepared.card
    if (JSON.stringify(expected) !== JSON.stringify({ title, rows, note })) return finish(stored, 'failed', OUTCOME_TEXTS.changed)

    if (prepared.again && !second) {
        if (!(await swap(store, stored, { ...prepared.again, secondId: randomBytes(16).toString('hex') }))) throw gone()
        return { state: 'waiting', text: 'Nothing is deleted yet. One more card asks you to confirm it.' }
    }

    const running = await swap(store, stored, { state: 'running', answeredAt: store.nowSeconds() })
    if (!running) throw gone()
    try {
        const text = await prepared.run(approved, person)
        return await finish(running, 'done', text).catch(() => ({ state: 'done' as const, text }))
    } catch (err) {
        if (err instanceof PartlyMade) return finish(running, err.unclear ? 'unknown' : 'failed', err.message).catch(() => ({ state: 'unknown' as const, text: err.message }))
        console.error('[crew-cubed-service] chief request not made', store.workspaceId, stored.record.kind, err instanceof Error ? err.name : 'unknown')
        const landed = clearlyRefused(err) && prepared.landed ? await prepared.landed().catch(() => null) : null
        if (landed) return finish(running, 'done', landed).catch(() => ({ state: 'done' as const, text: landed }))
        const [state, text] = clearlyRefused(err) && !prepared.landed ? (['failed', say(refusedBecause(err))] as const) : (['unknown', OUTCOME_TEXTS.unknown] as const)
        return finish(running, state, text).catch(() => ({ state, text }))
    }
}

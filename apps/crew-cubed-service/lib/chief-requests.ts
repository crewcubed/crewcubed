// The changes Chief asked for and an admin answers (docs/crew-cubed/designs/chief-approvals.md). Chief's door files a
// request and reads its outcome; only `answerRequest`, behind an admin's own hub session, makes the change.
import { createHash, randomBytes } from 'node:crypto'
import { CHIEF_REQUEST_STATES, chiefRequestRowSchema, type AnsweredChiefRequest, type ChiefRequest, type ChiefRequestState } from '@rerun/contracts'
import { z } from 'zod'

import { CHIEF_CHANGES, type ChangeContext, type ChangeKind, type Prepared } from './chief-changes.js'
import { ChiefRefusal, refusalOf } from './chief-errors.js'
import { countRequest } from './chief-limits.js'
import { ServiceError } from './errors.js'
import { HubBusy, HubFailed, HubNotFound, type ApprovedCall } from './hub.js'
import type { Redis } from './redis.js'

const REQUEST_LIFE_SECONDS = 24 * 60 * 60
const KEPT_SECONDS = 48 * 60 * 60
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

export const OUTCOME_TEXTS = {
    waiting: 'It waits for an admin, who sees it in the Crew Cubed app on the phone and in the Crew Cubed desktop app.',
    running: 'An admin approved it and it is being made. Look again in a minute.',
    unknown: 'An admin approved it, but Crew Cubed got no clear answer. It may have happened: look at the Dept. before asking again.',
    declined: 'An admin declined it. Nothing changed. Do not ask for the same change again.',
    expired: 'Nobody answered it in a day. Nothing changed.',
    changed: 'Something changed since this was asked, so nothing was done. Look again and ask again.',
} as const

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
    if (record.state === 'waiting' && (now >= record.askedAt + REQUEST_LIFE_SECONDS || record.askedAt < store.voidBefore)) return 'expired'
    if (record.state === 'running' && now >= (record.answeredAt ?? 0) + RUNNING_MAX_SECONDS) return 'unknown'
    return record.state
}

const isOld = (record: RequestRecord, now: number): boolean => now >= (record.answeredAt ?? record.askedAt) + KEPT_SECONDS

const textOf = (record: RequestRecord, state: ChiefRequestState): string => (state === 'done' || state === 'failed' ? (record.text ?? '') : OUTCOME_TEXTS[state])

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
    if (same.some(({ state, answeredAt }) => state === 'declined' && now < answeredAt + REQUEST_LIFE_SECONDS)) throw new ChiefRefusal('refused', OUTCOME_TEXTS.declined)
    if (kept.filter(({ record }) => stateOf(record, store) === 'waiting').length >= WAITING_MAX) throw new ChiefRefusal('refused', 'Too many requests wait for an admin already. Ask them to answer those first.')

    const prepared: Prepared<unknown> = await change.prepare(ctx, asked)
    await countRequest(store.redis, store.workspaceId, new Date(now * 1000))
    const old = kept.filter(({ record }) => isOld(record, now)).map(({ id }) => id)
    if (old.length) await store.redis(['HDEL', requestKey(store.workspaceId), ...old])
    const id = randomBytes(16).toString('hex')
    const record: RequestRecord = { kind, ...prepared.card, input: prepared.input, fingerprint, askedAt: now, state: 'waiting' }
    await store.redis(['HSET', requestKey(store.workspaceId), id, JSON.stringify(record)])
    await store.redis(['EXPIRE', requestKey(store.workspaceId), KEPT_SECONDS + REQUEST_LIFE_SECONDS])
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

export async function waitingRequests(store: RequestStore): Promise<ChiefRequest[]> {
    return (await all(store)).flatMap(({ id, record }) => (stateOf(record, store) === 'waiting' ? [{ id, kind: record.kind, title: record.title, rows: record.rows, note: record.note, askedAt: record.askedAt, expiresAt: record.askedAt + REQUEST_LIFE_SECONDS }] : []))
}

const gone = () => new ServiceError('requestGone', 'This request was already answered, or it ran out.')
const ANSWERED: Partial<RequestRecord> = { rows: [], note: '', input: null }

async function waiting(store: RequestStore, id: string): Promise<Stored> {
    const stored = await one(store, id)
    if (!stored || stateOf(stored.record, store) !== 'waiting') throw gone()
    return stored
}

export async function declineRequest(store: RequestStore, id: string): Promise<AnsweredChiefRequest> {
    if (!(await swap(store, await waiting(store, id), { ...ANSWERED, state: 'declined', answeredAt: store.nowSeconds() }))) throw gone()
    return { state: 'declined', text: 'Declined. Nothing changed.' }
}

// The hub said no to the write itself: nothing was made. Every other failure after it was sent leaves it open.
const clearlyRefused = (err: unknown) => err instanceof HubNotFound || err instanceof HubBusy || (err instanceof HubFailed && err.status < 500)

export async function approveRequest(store: RequestStore, ctx: ChangeContext, approved: ApprovedCall, id: string): Promise<AnsweredChiefRequest> {
    const stored = await waiting(store, id)
    const change = CHIEF_CHANGES[stored.record.kind]
    if (!change) throw gone()
    const finish = async (from: Stored, state: 'done' | 'failed' | 'unknown', text: string): Promise<AnsweredChiefRequest> => {
        await swap(store, from, { ...ANSWERED, state, text, answeredAt: store.nowSeconds() })
        return { state, text }
    }

    let prepared: Prepared<unknown>
    try {
        prepared = await change.prepare(ctx, stored.record.input)
        await ctx.reserve(change.writeCalls)
    } catch (err) {
        const refusal = refusalOf(err)
        if (refusal.code === 'refused') return finish(stored, 'failed', refusal.message)
        // The hub or the store did not answer: the request still waits, to be tapped again.
        throw new ServiceError('hubUnavailable', 'Crew Cubed could not reach your workspace. Nothing changed. Try again in a minute.')
    }
    const { title, rows, note } = stored.record
    if (JSON.stringify(prepared.card) !== JSON.stringify({ title, rows, note })) return finish(stored, 'failed', OUTCOME_TEXTS.changed)

    const running = await swap(store, stored, { state: 'running', answeredAt: store.nowSeconds() })
    if (!running) throw gone()
    try {
        const text = await prepared.run(approved)
        return await finish(running, 'done', text).catch(() => ({ state: 'done' as const, text }))
    } catch (err) {
        console.error('[crew-cubed-service] chief request not made', store.workspaceId, stored.record.kind, err instanceof Error ? err.name : 'unknown')
        const [state, text] = clearlyRefused(err) ? (['failed', 'Your workspace refused it, so nothing changed.'] as const) : (['unknown', OUTCOME_TEXTS.unknown] as const)
        return finish(running, state, text).catch(() => ({ state, text }))
    }
}

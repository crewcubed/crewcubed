// [CREW-CUBED] The other workspace (docs/crew-cubed/crew-home-plan.md): a payer has one Work and one Personal workspace on one
// plan, and whoever started with one turns the other on later, free. Only the person who pays may, only once, and never a
// second of the same kind: the kind is ours to set. Made with the sign-up's own steps, so every step can run again.
import { randomUUID } from 'node:crypto'

import { LEAD_DEPTS, LEAD_NAMES, OTHER_WORKSPACE_NAME_MAX, OTHER_WORKSPACE_NAMES, type CrewCubedOtherWorkspace } from '@rerun/contracts'
import { z } from 'zod'

import { ServiceError } from './errors.js'
import { HubNotFound } from './hub.js'
import { endedAlready } from './plan-end.js'
import { failure, firstNameOf, HOME_HELLO, machineNotUp, makeWorkspace, oneLine, refused, signUpOpen, startCredits, type Part, type SignUpDeps } from './signup.js'
import { turnedOnEmail } from './signup-email.js'
import { tellJason } from './upgrade-care.js'
import { kindOf, noteWorkspace, otherKind, pairOf, SECOND_ENDING, type WorkspaceKind } from './workspace-kind.js'

type Row = { from: number; kind: WorkspaceKind; name: string; email: string; greetingName: string; since: number; part: Part; told?: number }

// By the Checkout that pays for both.
const ROWS = 'upgrades:v1:other-workspaces'
const JOINED = 'upgrades:v1:other-workspaces-joined'
const lockKey = (id: string) => `upgrades:v1:other-workspace-lock:${id}`
// Longer than the function may run (vercel.json).
const LOCK_SECONDS = 310
const TROUBLE_AFTER_MS = 30 * 60 * 1000
// The Work one made beside a Personal first. The Personal one beside a Work first is named as a sign-up names it.
export const WORK_ENDING = ':work'
const ENDINGS: Readonly<Record<WorkspaceKind, string>> = { personal: SECOND_ENDING, work: WORK_ENDING }

const workspaceView = z.looseObject({ externalId: z.string().nullish() })
const startBody = z.object({ name: z.string().max(200).optional() }).nullish()

export type OtherCaller = { workspaceId: number; email: string | null }

async function readRow(deps: SignUpDeps, id: string): Promise<Row | null> {
    const raw = await deps.kv(['HGET', ROWS, id])
    return typeof raw === 'string' ? (JSON.parse(raw) as Row) : null
}
const saveRow = (deps: SignUpDeps, id: string, row: Row) => deps.kv(['HSET', ROWS, id, JSON.stringify(row)])

// The Checkout that pays for a workspace: its own name at the hub, without the ending of a second one.
async function checkoutOf(deps: SignUpDeps, workspaceId: number): Promise<string | null> {
    const answer = await deps.signUpOrg('getWorkspace', { params: { workspaceId } }).catch((err: unknown) => {
        if (err instanceof HubNotFound) return null
        throw err
    })
    const externalId = workspaceView.safeParse(answer).data?.externalId
    if (!externalId) return null
    for (const ending of Object.values(ENDINGS)) if (externalId.endsWith(ending)) return externalId.slice(0, -ending.length)
    return externalId
}

type Standing = { checkoutId: string; kind: WorkspaceKind; other: WorkspaceKind; otherId?: number; row: Row | null; payer: boolean; firstName: string; ended: boolean; signingUp: boolean }

// Everything is read again each time: what Stripe says of the plan, and what we hold of its workspaces.
async function standingOf(deps: SignUpDeps, caller: OtherCaller): Promise<Standing | null> {
    const checkoutId = await checkoutOf(deps, caller.workspaceId)
    if (!checkoutId) return null
    const checkout = await deps.stripe.checkoutOf(checkoutId).catch(() => null)
    if (!checkout || checkout.payment_link !== deps.planLink || checkout.mode !== 'subscription' || checkout.status !== 'complete') return null
    const [kind, pair, row, ended, signingUp] = await Promise.all([
        kindOf(deps.kv, caller.workspaceId),
        pairOf(deps.kv, checkoutId),
        readRow(deps, checkoutId),
        endedAlready(deps.kv, checkoutId),
        signUpOpen(deps, checkoutId),
    ])
    const other = otherKind(kind)
    const payer = !!caller.email && caller.email.trim().toLowerCase() === (checkout.customer_details?.email ?? '').trim().toLowerCase()
    return { checkoutId, kind, other, ...(pair[other] === undefined ? {} : { otherId: pair[other] }), row, payer, firstName: firstNameOf(checkout) || 'there', ended, signingUp }
}

function view(standing: Standing): CrewCubedOtherWorkspace {
    const { kind, other, otherId, row } = standing
    const names = { lead: LEAD_NAMES[other === 'personal' ? 'butler' : 'chief'], dept: LEAD_DEPTS[other === 'personal' ? 'butler' : 'chief'] }
    // The sign-up's own second one is written down as soon as it is made, before anybody is let in.
    if (row || (standing.signingUp && otherId !== undefined)) return { kind, other, state: 'making', ...names }
    if (otherId !== undefined) return { kind, other, state: 'ready', workspaceId: otherId, ...names }
    return { kind, other, state: standing.payer && !standing.ended && !standing.signingUp ? 'none' : 'unavailable', ...names }
}

// What the apps show: nothing at all while Personal is not open to this person, or for a workspace no plan pays for.
export async function otherWorkspace(deps: SignUpDeps | null, caller: OtherCaller): Promise<CrewCubedOtherWorkspace | { state: 'unavailable' }> {
    if (!deps?.personalWorkspaces(caller.email)) return { state: 'unavailable' }
    const standing = await standingOf(deps, caller)
    return standing ? view(standing) : { state: 'unavailable' }
}

// The hub takes an invitation only at a sign-in, and this person is signed in already: without this the new workspace is
// "ready" and missing from their list. `join` asks the hub as the person, once; one that fails is tried at the next look.
export async function joinReady(deps: SignUpDeps, userId: string, shown: Awaited<ReturnType<typeof otherWorkspace>>, join: () => Promise<boolean>): Promise<void> {
    if (shown.state !== 'ready') return
    const mark = `${shown.workspaceId}:${userId}`
    if (await deps.kv(['HGET', JOINED, mark])) return
    if (await join().catch(() => false)) await deps.kv(['HSET', JOINED, mark, '1'])
}

// Written down before the answer, so it is never lost; the work goes on after it. True when there is work to do.
export async function startOtherWorkspace(deps: SignUpDeps | null, caller: OtherCaller, body: unknown, now = Date.now()): Promise<{ answer: CrewCubedOtherWorkspace; checkoutId: string | null }> {
    if (!deps?.personalWorkspaces(caller.email)) throw new ServiceError('notForSale', 'This is not open yet.')
    const asked = startBody.safeParse(body)
    if (!asked.success) throw new ServiceError('badInput', 'That name is too long.')
    const standing = await standingOf(deps, caller)
    if (!standing) throw new ServiceError('planInactive', 'This workspace has no Crew Cubed plan.')
    // Asked twice, or already there: the same answer, and nothing more is made.
    if (standing.row || standing.otherId !== undefined) return { answer: view(standing), checkoutId: standing.row ? standing.checkoutId : null }
    if (!standing.payer) throw new ServiceError('notAdmin', 'Only the person who pays for this plan can turn on its other workspace.')
    if (standing.ended) throw new ServiceError('planInactive', 'This plan has ended.')
    if (standing.signingUp) throw new ServiceError('planInactive', 'Your plan is still being set up. Try again in a few minutes.')
    const row: Row = {
        from: caller.workspaceId,
        kind: standing.other,
        name: oneLine(asked.data?.name ?? '', OTHER_WORKSPACE_NAME_MAX) || OTHER_WORKSPACE_NAMES[standing.other],
        email: (caller.email as string).trim().toLowerCase(),
        greetingName: standing.firstName,
        since: now,
        part: {},
    }
    await deps.kv(['HSETNX', ROWS, standing.checkoutId, JSON.stringify(row)])
    return { answer: view({ ...standing, row }), checkoutId: standing.checkoutId }
}

const greeting = (row: Row): string =>
    row.kind === 'personal'
        ? `Hi Butler, I just turned on my Personal workspace. It is for my home and personal life, and I call it ${row.name}. My work has a workspace of its own. ${HOME_HELLO}`
        : `Hi Chief, I just turned on my Work workspace. It is called ${row.name}. My personal life has a workspace of its own, so this one is only for work. ${HOME_HELLO}`

// Takes one as far as it can go now.
export async function advanceOtherWorkspace(deps: SignUpDeps, checkoutId: string, now = Date.now()): Promise<'done' | 'waits' | 'locked' | 'none'> {
    const mine = randomUUID()
    if ((await deps.kv(['SET', lockKey(checkoutId), mine, 'NX', 'EX', LOCK_SECONDS])) !== 'OK') return 'locked'
    try {
        const row = await readRow(deps, checkoutId)
        if (!row) return 'none'
        // Cancelled and ended meanwhile: what was made is closed with its plan (lib/plan-end.ts), and nothing more is.
        if (await endedAlready(deps.kv, checkoutId)) return void (await deps.kv(['HDEL', ROWS, checkoutId])), 'none'
        const externalId = `${checkoutId}${ENDINGS[row.kind]}`
        try {
            const outcome = await makeWorkspace(
                deps,
                {
                    checkoutId,
                    externalId,
                    name: row.name,
                    email: row.email,
                    greeting: greeting(row),
                    save: () => saveRow(deps, checkoutId, row),
                    credits: () => startCredits(deps, row.part.workspaceId as number, externalId),
                    // The first one may be older than the record of who has what: both are written down now.
                    made: () => noteWorkspace(deps.kv, checkoutId, otherKind(row.kind), row.from),
                },
                row.part,
                row.kind,
            )
            if (outcome === 'waits') return 'waits'
            // Only a courtesy: the app says it too, so an email that cannot go out never holds the workspace back.
            const mail = turnedOnEmail(row.email, { greetingName: row.greetingName, name: row.name, kind: row.kind, credits: deps.planCredits })
            const mailed = deps.sendMail ? await deps.sendMail(mail, `other-workspace-${checkoutId}`).then(() => true, () => false) : false
            // The customer's address leaves our store with the row.
            await deps.kv(['HDEL', ROWS, checkoutId])
            await tellJason(deps, `A customer turned on their ${row.kind === 'personal' ? 'Personal' : 'Work'} workspace: ${row.part.workspaceId}, beside workspace ${row.from}, on the same plan.${mailed ? '' : ' The email about it did not go out; the app tells them.'}`)
            return 'done'
        } catch (err) {
            // Never the customer's own words: this text reaches Jason through an AI, and the logs.
            console.error('[crew-cubed-service] other workspace: stopped', checkoutId, failure(err))
            const stuck = refused(err) || (!machineNotUp(err) && now - row.since >= TROUBLE_AFTER_MS)
            if (stuck && !row.told && (await tellJason(deps, `A customer's second workspace (beside workspace ${row.from}) is not finished: ${failure(err)}. The service keeps trying every 15 minutes.`))) {
                await saveRow(deps, checkoutId, { ...row, told: now })
            }
            return 'waits'
        }
    } finally {
        if ((await deps.kv(['GET', lockKey(checkoutId)])) === mine) await deps.kv(['DEL', lockKey(checkoutId)])
    }
}

async function allRows(deps: SignUpDeps): Promise<{ id: string; row: Row }[]> {
    const flat = await deps.kv(['HGETALL', ROWS])
    if (!Array.isArray(flat)) return []
    return flat.flatMap((value, index) => (index % 2 ? [{ id: String(flat[index - 1]), row: JSON.parse(String(value)) as Row }] : []))
}

export async function sweepOtherWorkspaces(deps: SignUpDeps, now = Date.now()): Promise<void> {
    for (const { id, row } of await allRows(deps)) {
        if (!deps.personalWorkspaces(row.email)) continue
        await advanceOtherWorkspace(deps, id, now).catch(err => console.error('[crew-cubed-service] other workspace: sweep failed', id, failure(err)))
    }
}

// The hub says a workspace's setup ended: only a signal, everything is read again.
export async function otherWorkspaceSetUp(deps: SignUpDeps, workspaceId: number): Promise<void> {
    const found = (await allRows(deps)).find(({ row }) => row.part.workspaceId === workspaceId)
    if (found && deps.personalWorkspaces(found.row.email)) await advanceOtherWorkspace(deps, found.id)
}

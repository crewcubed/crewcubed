// [CREW-CUBED] When a Crew Cubed plan ends, its workspaces close (docs/crew-cubed/designs/plan-end.md): archived, never deleted,
// and opened again if the plan is paid after all. Nothing here can delete a workspace: 30 days later Jason is told, and he decides.
import { HubFailed, HubNotFound, hubReason, type ClosingOperation, type OrgCall } from './hub.js'
import type { KvCommand } from './kv.js'
import { tellJason, type CareDeps } from './upgrade-care.js'

export type PlanEndDeps = CareDeps & {
    // Null while closing is switched off (PLAN_END_CLOSES).
    closingOrg: OrgCall<ClosingOperation> | null
}

// One plan that was cancelled or ended. `ends`: when it does, or did. `final`: it cannot be paid again. `closed`: the workspaces the
// hub has put away, each once. The rest is what Jason has heard: the coming end, the closing, the 30 days, and when a refusal was last told.
export type PlanEnd = {
    checkoutId: string
    workspaceIds: number[]
    since: number
    ends: string
    ended: boolean
    final: boolean
    closed: number[]
    closedAt?: number
    toldEnds?: boolean
    toldClosed?: boolean
    toldOver?: boolean
    refusedAt?: number
}

const PLAN_ENDS = 'upgrades:v1:plan-ends'
const DAY_MS = 24 * 60 * 60 * 1000
// What the Terms promise: 30 days to ask for a copy.
export const KEPT_MS = 30 * DAY_MS
const HUB_TIMEOUT_MS = 60_000

const dateOf = (at: string | number) => new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'America/Los_Angeles' }).format(new Date(at))
const named = (ids: readonly number[]) => (ids.length === 1 ? `workspace ${ids[0]}` : `workspaces ${ids.join(' and ')}`)
const are = (ids: readonly number[]) => (ids.length === 1 ? 'is' : 'are')
const save = (kv: KvCommand, planId: string, record: PlanEnd) => kv(['HSET', PLAN_ENDS, planId, JSON.stringify(record)])
const forget = (kv: KvCommand, planId: string) => kv(['HDEL', PLAN_ENDS, planId])

async function read(kv: KvCommand, planId: string): Promise<PlanEnd | null> {
    const raw = await kv(['HGET', PLAN_ENDS, planId])
    return typeof raw === 'string' ? (JSON.parse(raw) as PlanEnd) : null
}

async function allEnds(kv: KvCommand): Promise<{ planId: string; record: PlanEnd }[]> {
    const flat = await kv(['HGETALL', PLAN_ENDS])
    if (!Array.isArray(flat)) return []
    return flat.flatMap((value, index) => (index % 2 ? [{ planId: String(flat[index - 1]), record: JSON.parse(String(value)) as PlanEnd }] : []))
}

// What Stripe says of the plan now, `ends` null while it goes on. No workspaces: its sign-up has not made one yet.
export type PlanNow = { planId: string; checkoutId: string; workspaceIds: number[]; ends: string | null; ended: boolean; final: boolean }

// Brings the plan's workspaces to it, and names the ones it opened again. The caller read the plan under its lock.
export async function followPlanEnd(deps: PlanEndDeps, plan: PlanNow, now = Date.now()): Promise<number[]> {
    if (!deps.closingOrg) return []
    const before = await read(deps.kv, plan.planId)
    if (plan.ends === null) return before ? goesOn(deps, plan.planId, before, now) : []
    const { planId, checkoutId, workspaceIds, ended, final } = plan
    const record: PlanEnd = {
        since: now,
        closed: [],
        ...before,
        checkoutId,
        workspaceIds,
        ended,
        final,
        ends: before?.ended ? before.ends : plan.ends,
        // A cancel moved to another date is news.
        toldEnds: before?.ends === plan.ends && before.toldEnds,
    }
    // Kept before anything is tried, so the sweep knows of it whatever fails.
    await save(deps.kv, planId, record)
    if (workspaceIds.length === 0) return []
    if (ended) await close(deps, planId, record, now)
    else if (!record.toldEnds) {
        record.toldEnds = await tellJason(deps, `A customer cancelled their Crew Cubed plan. It ends on ${dateOf(record.ends)}, and ${named(workspaceIds)} will close then. Nothing is deleted.`)
        await save(deps.kv, planId, record)
    }
    return []
}

async function close(deps: PlanEndDeps, planId: string, record: PlanEnd, now: number): Promise<void> {
    for (const workspaceId of record.workspaceIds.filter(id => !record.closed.includes(id))) {
        // The hub marks a workspace archived before its machine stops, so only a call it answered well counts, never the status.
        const done = await ask(deps, planId, record, 'archiveWorkspace', workspaceId, now)
        if (done === 'refused') continue
        if (done === 'gone') record.workspaceIds = record.workspaceIds.filter(id => id !== workspaceId)
        else {
            record.closed.push(workspaceId)
            record.closedAt ??= now
            record.toldClosed = false
        }
        await save(deps.kv, planId, record)
    }
    if (record.toldClosed || record.closed.length === 0 || record.workspaceIds.some(id => !record.closed.includes(id))) return
    record.toldClosed = await tellJason(deps, `A Crew Cubed plan has ended, so ${named(record.closed)} ${are(record.closed)} closed: nobody can open it and its crew has stopped. The data is kept, and I will remind you on ${dateOf((record.closedAt ?? now) + KEPT_MS)}.`)
    await save(deps.kv, planId, record)
}

// Kept, or paid after all.
async function goesOn(deps: PlanEndDeps, planId: string, record: PlanEnd, now: number): Promise<number[]> {
    const wasClosed = record.closed.length > 0
    const reopened: number[] = []
    const gone: number[] = []
    // Paid: whatever the hub refuses now, nobody is told to delete it.
    if (record.ended) await save(deps.kv, planId, Object.assign(record, { ended: false }))
    for (const workspaceId of [...record.closed]) {
        const done = await ask(deps, planId, record, 'restoreWorkspace', workspaceId, now)
        if (done === 'refused') continue
        ;(done === 'gone' ? gone : reopened).push(workspaceId)
        record.closed = record.closed.filter(id => id !== workspaceId)
        await save(deps.kv, planId, record)
    }
    // Its end is past, so the sweep comes back for the ones the hub refused.
    if (record.closed.length === 0) await forget(deps.kv, planId)
    if (gone.length > 0) await tellJason(deps, `A Crew Cubed plan that had ended is paid again, but ${named(gone)} ${gone.length === 1 ? 'was' : 'were'} deleted. The customer needs a new one, or a refund.`)
    if (reopened.length > 0) await tellJason(deps, `A Crew Cubed plan that had ended is paid again, so ${named(reopened)} ${are(reopened)} open again.`)
    if (!wasClosed && record.toldEnds) await tellJason(deps, `The customer who cancelled is keeping their Crew Cubed plan. Nothing changes for ${named(record.workspaceIds)}.`)
    return reopened
}

// `gone`: the hub has no such workspace any more. A refusal is told once a day; the sweep tries again.
async function ask(deps: PlanEndDeps, planId: string, record: PlanEnd, operation: 'archiveWorkspace' | 'restoreWorkspace', workspaceId: number, now: number): Promise<'done' | 'gone' | 'refused'> {
    try {
        await deps.closingOrg!(operation, { params: { workspaceId }, timeoutMs: HUB_TIMEOUT_MS })
        return 'done'
    } catch (err) {
        if (isGone(err)) return 'gone'
        const why = err instanceof HubFailed ? `${err.status} ${err.reason ?? err.message}` : err instanceof Error ? err.message : 'unknown'
        console.error('[crew-cubed-service] plan end:', operation, 'not done', workspaceId, why)
        if (record.refusedAt !== undefined && now - record.refusedAt < DAY_MS) return 'refused'
        const what = operation === 'archiveWorkspace' ? 'closed, though its plan has ended' : 'opened again, though its plan is paid'
        if (await tellJason(deps, `Workspace ${workspaceId} could not be ${what} (${why}). I keep trying every 15 minutes.`)) {
            record.refusedAt = now
            await save(deps.kv, planId, record)
        }
        return 'refused'
    }
}

// Any other 404 (a wrong address, a missing route) is a refusal.
const isGone = (err: unknown) => err instanceof HubNotFound && hubReason(err.answer) === 'workspaceNotFound'

function toFollow(record: PlanEnd, now: number): boolean {
    if (!record.ended) return !record.toldEnds || Date.parse(record.ends) <= now
    // One that can still be paid is asked about for as long as it is closed. A final one for a day more: its sign-up may have
    // been making a workspace when it ended.
    return !record.final || !record.toldClosed || now - (record.closedAt ?? now) < DAY_MS
}

// What a webhook left undone or never brought: `follow` reads the plan again and comes back through `followPlanEnd`.
export async function sweepPlanEnds(deps: PlanEndDeps, follow: (planId: string) => Promise<void>, now = Date.now()): Promise<void> {
    if (!deps.closingOrg) return
    for (const { planId, record: found } of await allEnds(deps.kv)) {
        try {
            if (toFollow(found, now)) await follow(planId)
            const record = await read(deps.kv, planId)
            if (!record?.ended) continue
            // Ended before it had a workspace, and none came in a day.
            if (record.workspaceIds.length === 0 && now - record.since >= DAY_MS) await forget(deps.kv, planId)
            else if (record.toldClosed && !record.toldOver && now - (record.closedAt ?? now) >= KEPT_MS) await thirtyDaysOver(deps, planId, record)
        } catch (err) {
            // One plan that cannot be read must not hold up the others.
            console.error('[crew-cubed-service] plan end: sweep could not look at', planId, err instanceof Error ? err.message : 'unknown')
        }
    }
}

async function thirtyDaysOver(deps: PlanEndDeps, planId: string, record: PlanEnd): Promise<void> {
    const kept: number[] = []
    for (const workspaceId of record.closed) {
        try {
            const { status } = (await deps.closingOrg!('getWorkspace', { params: { workspaceId } })) as { status?: string }
            if (status === 'archived') kept.push(workspaceId)
        } catch (err) {
            if (!isGone(err)) throw err
        }
    }
    // Deleted already, or opened again by hand.
    if (kept.length === 0) return void (await forget(deps.kv, planId))
    const first = record.final ? '' : ' Cancel the plan in Stripe first: it can still be paid.'
    record.toldOver = await tellJason(deps, `The 30 days are over for ${named(kept)}, closed on ${dateOf(record.closedAt!)} when the plan ended. If you agree, delete ${kept.length === 1 ? 'it' : 'them'} in the Rerun console.${first} Nothing is deleted until you do.`)
    if (record.toldOver) await save(deps.kv, planId, record)
}

const ofCheckout = async (kv: KvCommand, checkoutId: string) => (await allEnds(kv)).find(({ record }) => record.checkoutId === checkoutId)?.record

// The closed workspaces of an earlier Checkout, for a customer who buys again.
export const closedOf = async (kv: KvCommand, checkoutId: string): Promise<number[]> => (await ofCheckout(kv, checkoutId))?.closed ?? []

// Refunded and cancelled while its sign-up was still at work.
export const endedAlready = async (kv: KvCommand, checkoutId: string): Promise<boolean> => (await ofCheckout(kv, checkoutId))?.ended === true

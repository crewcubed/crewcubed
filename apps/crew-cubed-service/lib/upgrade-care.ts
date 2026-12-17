// [CREW-CUBED] Upgrades after the payment (docs/crew-cubed/upgrades.md, "When the hub refuses"): a paid resize
// or credit move the hub refused is tried again for a day, then Jason hears of it through Chief, who sends him
// a phone notification; he decides to fix it or refund. Credits that could not move are told at once, and a
// reserve under the buffer once a day: the hub has no way for the service to refill it.
import { FOREMAN_AGENT_ID } from '@rerun/contracts'

import { HubFailed, type BillingOperation, type OrgCall } from './hub.js'
import type { KvCommand } from './kv.js'

export type CareDeps = {
    kv: KvCommand
    billingOrg: OrgCall<BillingOperation> | null
    // Jason's own workspace, where Chief reaches him; null tells nobody but the logs.
    alertWorkspace: number | null
}

export type ProblemKind = 'resize' | 'credits'
// `toldAtOnce`: the first alert reached Jason; until it has, every sweep tries it again.
type Problem = { since: number; alerted: boolean; detail: string; toldAtOnce?: boolean }

export const RETRY_FOR_MS = 24 * 60 * 60 * 1000
const PROBLEMS = 'upgrades:v1:problems'
const RESERVE_ALERTED = 'upgrades:v1:reserve-alerted'
const field = (workspaceId: number, kind: ProblemKind) => `${workspaceId}:${kind}`

export async function noteProblem(deps: CareDeps, workspaceId: number, kind: ProblemKind, detail: string, now = Date.now()): Promise<void> {
    const raw = await deps.kv(['HGET', PROBLEMS, field(workspaceId, kind)])
    if (typeof raw === 'string') return
    await deps.kv(['HSET', PROBLEMS, field(workspaceId, kind), JSON.stringify({ since: now, alerted: false, detail } satisfies Problem)])
}

// Told as soon as the problem is noted, and again on each later try until Chief has passed it on.
export async function tellAtOnce(deps: CareDeps, workspaceId: number, kind: ProblemKind, text: string): Promise<void> {
    const raw = await deps.kv(['HGET', PROBLEMS, field(workspaceId, kind)])
    if (typeof raw !== 'string') return
    const problem = JSON.parse(raw) as Problem
    if (problem.toldAtOnce) return
    if (await tellJason(deps, text)) await deps.kv(['HSET', PROBLEMS, field(workspaceId, kind), JSON.stringify({ ...problem, toldAtOnce: true })])
}

export const clearProblem = (deps: CareDeps, workspaceId: number, kind: ProblemKind) => deps.kv(['HDEL', PROBLEMS, field(workspaceId, kind)])

export async function openProblems(deps: CareDeps): Promise<{ workspaceId: number; kind: ProblemKind; problem: Problem }[]> {
    const flat = await deps.kv(['HGETALL', PROBLEMS])
    if (!Array.isArray(flat)) return []
    const found: { workspaceId: number; kind: ProblemKind; problem: Problem }[] = []
    for (let index = 0; index + 1 < flat.length; index += 2) {
        const [id, kind] = String(flat[index]).split(':')
        try {
            if (kind === 'resize' || kind === 'credits') found.push({ workspaceId: Number(id), kind, problem: JSON.parse(String(flat[index + 1])) as Problem })
        } catch {
            continue
        }
    }
    return found
}

// Chief is asked, in Jason's workspace, to send him a phone notification with the text as it is.
export async function tellJason(deps: CareDeps, text: string): Promise<boolean> {
    console.error(`[crew-cubed-service] UPGRADES NEEDS JASON: ${text}`)
    if (!deps.billingOrg || deps.alertWorkspace === null) return false
    const message = `Crew Cubed billing needs Jason. Send him a phone notification (notify_user) with this text, word for word, and do nothing else: "${text}"`
    try {
        await deps.billingOrg('runWorkspaceTool', { params: { workspaceId: deps.alertWorkspace, tool: 'send_message' }, body: { agentId: FOREMAN_AGENT_ID, message, waitSeconds: 1 } })
        return true
    } catch (err) {
        console.error('[crew-cubed-service] upgrades: Chief could not be reached', deps.alertWorkspace, err instanceof HubFailed ? `${err.status} ${err.reason ?? ''} ${err.message}` : err)
        return false
    }
}

// A problem still open after a day is told once.
export async function alertIfOverdue(deps: CareDeps, workspaceId: number, kind: ProblemKind, now = Date.now()): Promise<void> {
    const raw = await deps.kv(['HGET', PROBLEMS, field(workspaceId, kind)])
    if (typeof raw !== 'string') return
    const problem = JSON.parse(raw) as Problem
    if (problem.alerted || now - problem.since < RETRY_FOR_MS) return
    const what = kind === 'resize' ? 'a machine size it paid for' : 'AI credits it paid for'
    if (await tellJason(deps, `Workspace ${workspaceId} still has not got ${what} after a day of retries (${problem.detail}). Fix it in the Rerun console, or refund it in Stripe.`)) {
        await deps.kv(['HSET', PROBLEMS, field(workspaceId, kind), JSON.stringify({ ...problem, alerted: true })])
    }
}

// The reserve Jason keeps so a paid pack moves at once (Jason, 2026-12-17: about $200 of credit).
export const RESERVE_BUFFER_CREDITS = 20_000

// Told at most once a day.
export async function alertLowReserve(deps: CareDeps, reserveCredits: number): Promise<void> {
    if (reserveCredits >= RESERVE_BUFFER_CREDITS) return
    if ((await deps.kv(['SET', RESERVE_ALERTED, '1', 'NX', 'EX', 24 * 60 * 60])) !== 'OK') return
    await tellJason(deps, `The AI credit reserve is down to ${reserveCredits.toLocaleString('en-US')} credits, under the ${RESERVE_BUFFER_CREDITS.toLocaleString('en-US')} you keep. Packs stay on sale; add credit in the Rerun console so paid packs keep moving at once.`)
}

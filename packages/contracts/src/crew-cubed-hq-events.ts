// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The events Crew HQ plays, found outside the director by each app's stage. A hand-off: one Crew
// Member opening a conversation on another, read from the origin the hub records on it, so no message
// is ever parsed. Moved unchanged from the desktop's main process (crew-blocks/handoffs.ts).

import type { AgentConversationsOverview } from './conversation.js'

type OverviewRow = AgentConversationsOverview[number]

// `fromAgentId` is null when the hub names the caller without an id the building knows (an agent since
// removed): a courier carries the folder from the lobby's mail desk.
export type HqHandoff = { key: string; fromAgentId: string | null; fromName: string | null; toAgentId: string; at: string }

export const HQ_HANDOFF_MAX_AGE_MS = 2 * 60_000
const KEPT_KEYS = 200

export class HqHandoffTracker {
    private seen = new Set<string>()
    private started = false

    // The first read only records what exists, so old work is never replayed.
    first(rows: OverviewRow[]): void {
        for (const row of rows) if (row.latest) this.remember(keyOf(row.agentId, row.latest.engineSessionId))
        this.started = true
    }

    next(rows: OverviewRow[], townAgentIds: ReadonlySet<string>, now: number): HqHandoff[] {
        if (!this.started) {
            this.first(rows)
            return []
        }
        const handoffs: HqHandoff[] = []
        for (const { agentId, latest } of rows) {
            if (!latest) continue
            const key = keyOf(agentId, latest.engineSessionId)
            if (this.seen.has(key)) continue
            this.remember(key)
            const fromId = latest.originAgentId ?? null
            if (!fromId && !latest.originAgentName) continue
            const at = latest.createdAt ?? latest.updatedAt
            const time = Date.parse(at)
            if (!Number.isFinite(time) || now - time > HQ_HANDOFF_MAX_AGE_MS) continue
            handoffs.push({ key, fromAgentId: fromId && fromId !== agentId && townAgentIds.has(fromId) ? fromId : null, fromName: latest.originAgentName ?? null, toAgentId: agentId, at })
        }
        return handoffs
    }

    private remember(key: string): void {
        this.seen.add(key)
        if (this.seen.size > KEPT_KEYS) this.seen.delete(this.seen.values().next().value as string)
    }
}

const keyOf = (agentId: string, engineSessionId: string) => `${agentId}:${engineSessionId}`

// New hires (docs/crew-cubed/crew-hq.md, "New hire"): reads are the good reads only, and the caller starts
// again from null after the view was opened or shown again, the data was not healthy, or the workspace
// changed. An id missing from the previous read and present in this one is a candidate; present again in
// the next read, it walks in. More than HQ_HIRE_BATCH new ids in one read is an import: nobody walks in.
export const HQ_HIRE_BATCH = 3
export const HQ_HIRE_CONFIRM_MS = 180_000

export type HqHireState = { known: string[]; candidates: { id: string; at: number }[] }

export function hqNewHires(previous: HqHireState | null, ids: readonly string[], now: number): { state: HqHireState; walkIns: string[] } {
    if (!previous) return { state: { known: [...ids], candidates: [] }, walkIns: [] }
    const present = new Set(ids)
    const known = new Set(previous.known)
    const live = previous.candidates.filter((each) => now - each.at <= HQ_HIRE_CONFIRM_MS)
    const walkIns = live.filter((each) => present.has(each.id)).map((each) => each.id)
    const fresh = ids.filter((id) => !known.has(id))
    const candidates = fresh.length > HQ_HIRE_BATCH ? [] : fresh.map((id) => ({ id, at: now }))
    return { state: { known: [...ids], candidates }, walkIns }
}

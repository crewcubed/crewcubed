// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One agent calling another, read from the conversations overview: the hub records who opened a
// conversation on it (originAgentId / originAgentName), so no message is ever parsed.

import { agentConversationsOverviewSchema, type AgentConversationsOverview } from '@rerun/contracts'

// The tracker lives in the shared Crew HQ model; the main process keeps the one desktop instance.
export { HqHandoffTracker as HandoffTracker } from '@rerun/contracts'

type OverviewRow = AgentConversationsOverview[number]

export type Overview = { rows: OverviewRow[]; skipped: number; pending: number }

const MAX_ROWS = 500

export function readOverview(body: unknown): Overview {
    const rows: OverviewRow[] = []
    let skipped = 0
    for (const raw of Array.isArray(body) ? body.slice(0, MAX_ROWS) : []) {
        const parsed = agentConversationsOverviewSchema.element.safeParse(raw)
        if (parsed.success) rows.push(parsed.data)
        else skipped++
    }
    return { rows, skipped, pending: rows.reduce((sum, row) => sum + Math.max(0, row.pending), 0) }
}

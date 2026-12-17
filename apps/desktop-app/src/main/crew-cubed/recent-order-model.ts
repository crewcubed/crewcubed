// [CREW-CUBED] Recent order of the Conversation list (docs/crew-cubed/conversation-order.md). Added by
// Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

import { isSameOrigin } from '../url-policy'
import { byRecency, chiefIdOf, COWORKER_DOCK_FOREMAN_ID, type AgentConversationsOverview, type CoworkerDockCoworker } from '@rerun/contracts'

export type RecentRow = { id: string; name: string; updatedAt: string | null; pending: number; chief: boolean }

type OverviewRow = AgentConversationsOverview[number]

// Chief first, then the newest conversation first, then those with none. Ties keep the dock's order,
// which is the page's own (Dept. by Dept.). Rerun's Chief of Staff keeps its own tile on the page.
// `knownChief`: chief-identity.ts's id for the workspace, so a renamed Chief keeps his place.
export function recentOrder(coworkers: readonly CoworkerDockCoworker[], overview: readonly OverviewRow[], knownChief: string | null = null): RecentRow[] {
    const byAgent = new Map(overview.map((row) => [row.agentId, row]))
    const listed = coworkers.filter((coworker) => coworker.id !== COWORKER_DOCK_FOREMAN_ID)
    const chiefId = chiefIdOf(listed, knownChief)
    const rows = listed.map((coworker) => {
        const row = byAgent.get(coworker.id)
        return { id: coworker.id, name: coworker.name, latest: row?.latest ? { updatedAt: row.latest.updatedAt } : null, pending: Math.max(0, row?.pending ?? 0) }
    })
    const chief = rows.filter((row) => row.id === chiefId)
    const others = rows.filter((row) => row.id !== chiefId).sort(byRecency)
    return [...chief, ...others].map((row) => ({ id: row.id, name: row.name, updatedAt: row.latest?.updatedAt ?? null, pending: row.pending, chief: row.id === chiefId }))
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY

// The short age a row shows: now, 5m, 2h, 3d, 4w. Empty for no conversation or a date it cannot read.
export function shortAge(updatedAt: string | null, now: number): string {
    const at = updatedAt ? Date.parse(updatedAt) : Number.NaN
    if (!Number.isFinite(at)) return ''
    const age = Math.max(0, now - at)
    if (age < MINUTE) return 'now'
    if (age < HOUR) return `${Math.floor(age / MINUTE)}m`
    if (age < DAY) return `${Math.floor(age / HOUR)}h`
    if (age < WEEK) return `${Math.floor(age / DAY)}d`
    return `${Math.floor(age / WEEK)}w`
}

type Page = { getURL(): string }

// The page script's calls are answered only from the main window, while it shows the server's own pages.
export function isMainPage(sender: Page, main: Page | undefined, origin: string | null): boolean {
    return !!main && sender === main && !!origin && isSameOrigin(main.getURL(), origin)
}

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The Crew HQ list, shared by the desktop panel and the phone (docs/crew-cubed/crew-hq.md, "The list
// stays"): who needs the customer, and the search over the groups of hqListGroups.

import type { HqListGroupKind } from './crew-cubed-hq-floors.js'
import type { HqStatus } from './crew-cubed-hq-input.js'

// `boxLabel`: the Dept. word Crew HQ shows ("Chief's Office" for Chief's own Dept.).
export type HqListEntry = { name: string; status: HqStatus; boxLabel: string; createdOrder: number }

export type HqListSection<T extends HqListEntry> = { kind: HqListGroupKind; agents: readonly T[] }

const urgency = (status: HqStatus) => (status === 'waiting' ? 0 : status === 'error' ? 1 : 2)

// Crew Members that need the customer, then those in error, each oldest first.
export function hqNeedsYou<T extends HqListEntry>(agents: Iterable<T>): T[] {
    return [...agents].filter((agent) => urgency(agent.status) < 2).sort((a, b) => urgency(a.status) - urgency(b.status) || a.createdOrder - b.createdOrder)
}

// A search matches a Crew Member's name or its Dept. word. Without one, empty Depts. stay listed.
export function hqFilterList<T extends HqListEntry, S extends HqListSection<T>>(sections: readonly S[], agents: Iterable<T>, query: string): { shown: (S & { agents: T[] })[]; urgent: T[] } {
    const q = query.trim().toLowerCase()
    const matches = (agent: T) => !q || agent.name.toLowerCase().includes(q) || agent.boxLabel.toLowerCase().includes(q)
    return {
        shown: sections.map((section) => ({ ...section, agents: section.agents.filter(matches) })).filter((section) => section.agents.length > 0 || (!q && section.kind === 'dept')),
        urgent: hqNeedsYou(agents).filter(matches),
    }
}

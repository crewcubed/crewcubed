// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's hand-offs (docs/crew-cubed/crew-hq.md, "What the model takes in"): each board coworker's
// latest conversation, which carries who opened it, read by the same tracker as the desktop's. Lossy by
// design: only the latest conversation of each is seen.

import { HqHandoffTracker, type AgentConversationsOverview, type HqHandoff } from '@rerun/contracts'

import type { HomeCoworker } from '@/components/home/board'

export function handoffRows(coworkers: readonly Pick<HomeCoworker, 'id' | 'latest' | 'pending' | 'generalSessionId'>[]): AgentConversationsOverview {
    return coworkers.map(coworker => ({ agentId: coworker.id, latest: coworker.latest, pending: coworker.pending, generalSessionId: coworker.generalSessionId }))
}

// One feed per stage: the first read only records what exists, so old work is never replayed.
export class HqHandoffFeed {
    private tracker = new HqHandoffTracker()

    read(coworkers: readonly Pick<HomeCoworker, 'id' | 'latest' | 'pending' | 'generalSessionId'>[], drawn: ReadonlySet<string>, now: number): HqHandoff[] {
        return this.tracker.next(handoffRows(coworkers), drawn, now)
    }
}

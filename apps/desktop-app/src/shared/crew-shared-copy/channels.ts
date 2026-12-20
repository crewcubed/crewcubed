// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The shared Crew Member window (docs/crew-cubed/designs/own-add-a-copy.md): its page on `rerun-shell://app/`,
// its channels and what crosses them. The main process keeps the link's code and calls the Crew Cubed
// service; the page only draws.
import type { AddedShare, Dept, ShareCard } from '@rerun/contracts'
import type { UpgradesResult } from '../crew-upgrades/channels'

export const CREW_SHARED_COPY_PAGE = '/crew-shared-copy.html'

export const CREW_SHARED_COPY_IPC = {
    card: 'crew-shared-copy:card',
    depts: 'crew-shared-copy:depts',
    add: 'crew-shared-copy:add',
    close: 'crew-shared-copy:close',
} as const

export const CREW_SHARED_COPY_EVENTS = { refresh: 'crew-shared-copy:refresh' } as const

export type CrewSharedCopyApi = {
    card: () => Promise<UpgradesResult<ShareCard>>
    depts: () => Promise<UpgradesResult<Dept[]>>
    add: (deptId: string) => Promise<UpgradesResult<AddedShare>>
    close: () => void
    // Another share link came in while the window was open.
    onRefresh: (callback: () => void) => () => void
}

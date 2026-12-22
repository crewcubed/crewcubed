// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The window where an admin answers what Chief asked for (docs/crew-cubed/designs/chief-approvals.md): its page on
// `rerun-shell://app/`, its channels and what crosses them. The main process calls the Crew Cubed service; the page
// only draws, and sends back a request's id.
import type { AnsweredChiefRequest, ChiefRequestList } from '@rerun/contracts'
import type { UpgradesResult } from '../crew-upgrades/channels'

export const CREW_REQUESTS_PAGE = '/crew-requests.html'

export const CREW_REQUESTS_IPC = {
    list: 'crew-requests:list',
    approve: 'crew-requests:approve',
    decline: 'crew-requests:decline',
    later: 'crew-requests:later',
    close: 'crew-requests:close',
} as const

export const CREW_REQUESTS_EVENTS = { refresh: 'crew-requests:refresh' } as const

export type CrewRequestsApi = {
    list: () => Promise<UpgradesResult<ChiefRequestList>>
    approve: (id: string) => Promise<UpgradesResult<AnsweredChiefRequest>>
    decline: (id: string) => Promise<UpgradesResult<AnsweredChiefRequest>>
    // Closes the window until another request comes, or Chief starts another turn.
    later: () => void
    close: () => void
    onRefresh: (callback: () => void) => () => void
}

// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// When the desktop asks the service for what Chief wants changed, and when it shows it, kept free of Electron so it is
// tested on its own (docs/crew-cubed/designs/chief-approvals.md).
import type { CoworkerDockState } from '@rerun/contracts'
import { CREW_REQUESTS_PAGE } from '../../shared/crew-requests/channels'
import { LOCAL_ORIGIN } from '../url-policy'
import { chiefOf } from './local-shell/model'
import { serviceRequest, type ServiceCall } from './upgrades-model'

const REQUEST_ID = /^[0-9a-f]{32}$/
export const isRequestId = (id: unknown): id is string => typeof id === 'string' && REQUEST_ID.test(id)

type Build = (service: string, token: string, workspace: string) => ServiceCall
export const listCall: Build = (service, token, workspace) => serviceRequest(service, token, workspace, '/v1/chief/requests', 'GET')
export const answerCall = (id: string, how: 'approve' | 'decline'): Build => (service, token, workspace) => serviceRequest(service, token, workspace, `/v1/chief/requests/${id}/${how}`, 'POST', {})

export function isRequestsPage(raw: string): boolean {
    try {
        const url = new URL(raw)
        return `${url.protocol}//${url.host}` === LOCAL_ORIGIN && url.pathname === CREW_REQUESTS_PAGE
    } catch {
        return false
    }
}

// Chief's own call is held while he waits, so he reads as working: that is when a request comes.
export const chiefWorks = (state: CoworkerDockState, knownChief: string | null): boolean => {
    const id = chiefOf(state, knownChief)?.id
    return state?.coworkers.find(coworker => coworker.id === id)?.mood === 'working'
}

export const PACE = { working: 5_000, quiet: 2 * 60_000, member: 30 * 60_000 } as const
export const nextLook = (admin: boolean, working: boolean): number => (!admin ? PACE.member : working ? PACE.working : PACE.quiet)

// The window opens for a request the person has not put off, and closes once nothing waits.
export function windowFor(waiting: readonly string[], putOff: ReadonlySet<string>, open: boolean): 'open' | 'refresh' | 'close' | 'leave' {
    if (waiting.length === 0) return open ? 'close' : 'leave'
    if (open) return 'refresh'
    return waiting.some(id => !putOff.has(id)) ? 'open' : 'leave'
}

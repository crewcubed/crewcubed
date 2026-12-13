// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A request to the hub with the main window's session, its cookie and its user agent: the way
// Crew Campus reads and the local shell pages write, never from a page.

import { session as electronSession } from 'electron'
import { partitionFor } from '../server'

const HUB_TIMEOUT_MS = 15_000

export type HubFetch = (url: string, init: RequestInit & { headers: Record<string, string> }) => Promise<Response>

export function hubSessionFetch(origin: string): HubFetch {
    const session = electronSession.fromPartition(partitionFor(origin))
    return (url, init) => session.fetch(url, { ...init, headers: { ...init.headers, 'user-agent': session.getUserAgent() }, signal: AbortSignal.timeout(HUB_TIMEOUT_MS) })
}

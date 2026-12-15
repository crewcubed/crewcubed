// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The one read of the hub's conversations overview, shared by Crew HQ and the Conversation list's
// Recent order. The Recent order listens to every answer, so Crew HQ's reads keep it fresh too.

import { hubGet } from '../crew-blocks/data'
import { readOverview, type Overview } from '../crew-blocks/handoffs'
import { hubSessionFetch } from './hub-session'

export type OverviewAnswer = { status: 'ok'; overview: Overview } | { status: 'signed-out' } | { status: 'failed' }

type Listener = (workspaceId: string, overview: Overview) => void

const listeners = new Set<Listener>()

export async function readConversationsOverview(origin: string, workspaceId: string): Promise<OverviewAnswer> {
    const answer = await hubGet(hubSessionFetch(origin), origin, '/api/v1/agents/conversations', workspaceId)
    if (answer.status !== 'ok') return answer
    const overview = readOverview(answer.body)
    for (const listener of listeners) listener(workspaceId, overview)
    return { status: 'ok', overview }
}

export function onConversationsOverview(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

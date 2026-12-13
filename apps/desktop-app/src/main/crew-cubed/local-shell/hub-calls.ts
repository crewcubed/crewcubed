// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The only writes the shell makes to the hub, by construction: a new conversation with a coworker
// (Quick Ask) and the answer to a waiting request (the island). Both are routes every domain of the
// hub serves; nothing here takes a path from a page.

import { bestEffort, findPendingHitl } from '@rerun/contracts'
import type { IslandAnswerResult } from '../../../shared/crew-shell/channels'
import type { HubFetch } from '../hub-session'
import { conversationPath, requestOf, type ReadRequest, type ReplyBody } from './model'

const WORKSPACE_HEADER = 'x-workspace-id'
const MAX_TEXT = 4000

function headersFor(workspaceId: string | null, json: boolean): Record<string, string> {
    return { accept: 'application/json', ...(json ? { 'content-type': 'application/json' } : {}), ...(workspaceId ? { [WORKSPACE_HEADER]: workspaceId } : {}) }
}

// Let go of a body nobody reads without waiting: the run goes on on the engine either way.
function letGo(response: Response): void {
    if (response.body && !response.body.locked) bestEffort(response.body.cancel(), 'discard a hub response body')
}

export type ChatResult = { status: 'sent'; sessionId: string } | { status: 'signed-out' | 'busy' | 'failed' | 'empty' }

export async function askCoworker(fetch: HubFetch, origin: string, workspaceId: string | null, agentId: string, text: string): Promise<ChatResult> {
    const message = text.trim().slice(0, MAX_TEXT)
    if (!message) return { status: 'empty' }
    try {
        const response = await fetch(`${origin}/api/chat`, { method: 'POST', headers: headersFor(workspaceId, true), body: JSON.stringify({ agentId, text: message }), credentials: 'include' })
        const sessionId = response.headers.get('x-session-id')
        letGo(response)
        if (response.status === 401) return { status: 'signed-out' }
        if (response.status === 409) return { status: 'busy' }
        return response.ok && sessionId ? { status: 'sent', sessionId } : { status: 'failed' }
    } catch {
        return { status: 'failed' }
    }
}

export async function readRequest(fetch: HubFetch, origin: string, workspaceId: string | null, sessionId: string): Promise<ReadRequest | 'signed-out' | 'failed'> {
    const path = conversationPath(sessionId, 'messages')
    if (!path) return 'failed'
    try {
        const response = await fetch(`${origin}${path}`, { method: 'GET', headers: headersFor(workspaceId, false), credentials: 'include' })
        if (response.status === 401) return 'signed-out'
        if (!response.ok) return 'failed'
        const body: unknown = await response.json()
        const messages = Array.isArray(body) ? body.filter((message): message is { role: string; parts: unknown[] } => !!message && typeof message === 'object' && typeof message.role === 'string' && Array.isArray(message.parts)) : []
        return requestOf(findPendingHitl(messages))
    } catch {
        return 'failed'
    }
}

export async function sendReply(fetch: HubFetch, origin: string, workspaceId: string | null, sessionId: string, body: ReplyBody): Promise<IslandAnswerResult> {
    const path = conversationPath(sessionId, 'reply')
    if (!path) return 'failed'
    try {
        const response = await fetch(`${origin}${path}`, { method: 'POST', headers: headersFor(workspaceId, true), body: JSON.stringify(body), credentials: 'include' })
        letGo(response)
        if (response.status === 401) return 'signed-out'
        if (response.status === 409) return 'answered'
        return response.ok ? 'sent' : 'failed'
    } catch {
        return 'failed'
    }
}

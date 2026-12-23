// What an admin's Approve does in their own name, with the session their app sent and never our key: their rights and the
// workspace's rules are the hub's to check (docs/crew-cubed/designs/chief-crew-manager.md).
import { conversationMessageSchema, CREW_CUBED_SERVICE_HEADERS, findPendingHitl, inboxSchema, pendingQuestions } from '@rerun/contracts'
import { z } from 'zod'

import { HubFailed, HubNotFound } from './hub.js'

export type WaitingQuestion = { sessionId: string; toolCallId: string; question: string; options: string[] }

export type Person = {
    userId: string
    // The newest question this Crew Member left waiting that this person may answer; null when none can be answered with one text.
    questionFrom(crewMemberId: string): Promise<WaitingQuestion | null>
    reply(question: Pick<WaitingQuestion, 'sessionId' | 'toolCallId'>, text: string): Promise<void>
    invite(email: string): Promise<void>
    // The question the card on screen showed, for an answer.
    shown?: Pick<WaitingQuestion, 'sessionId' | 'toolCallId'>
}

const TIMEOUT_MS = 20_000
// The hub's own app routes answer `{ error, code }`, not the organization API's nested error.
const refusalCode = z.looseObject({ code: z.string() })

export function personOf(session: { origin: string; token: string; workspaceId: number; userId: string; send: typeof fetch; shown?: Person['shown'] }): Person {
    const call = async (method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> => {
        const res = await session.send(new URL(path, session.origin), {
            method,
            headers: { authorization: `Bearer ${session.token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(session.workspaceId), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        const data: unknown = await res.json().catch(() => null)
        if (res.ok) return data
        if (res.status === 404) throw new HubNotFound(data)
        throw new HubFailed(res.status, refusalCode.safeParse(data).data?.code, 'Crew Cubed could not reach your workspace. Try again in a moment.')
    }
    return {
        userId: session.userId,
        shown: session.shown,
        async questionFrom(crewMemberId) {
            const { items } = inboxSchema.parse(await call('GET', '/api/v1/inbox'))
            const newest = items.filter(item => item.agentId === crewMemberId && item.status === 'awaiting_question').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
            if (!newest) return null
            const messages = z.array(conversationMessageSchema).parse(await call('GET', `/api/v1/conversations/${encodeURIComponent(newest.sessionId)}/messages`))
            const pending = findPendingHitl(messages)
            if (pending?.kind !== 'question') return null
            const questions = pendingQuestions(pending.input)
            const [only] = questions
            if (!only || questions.length > 1) return null
            return { sessionId: newest.sessionId, toolCallId: pending.toolCallId, question: only.question, options: only.options.map(option => option.label) }
        },
        async reply({ sessionId, toolCallId }, text) {
            await call('POST', `/api/v1/conversations/${encodeURIComponent(sessionId)}/reply`, { action: 'reply', toolCallId, text })
        },
        async invite(email) {
            // The answer holds the invitation's link: it goes nowhere.
            await call('POST', '/api/v1/members/invites', { email })
        },
    }
}

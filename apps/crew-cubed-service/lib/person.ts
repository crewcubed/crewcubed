// What an admin's Approve does in their own name, with the session their app sent and never our key: their rights and the
// workspace's rules are the hub's to check (docs/crew-cubed/designs/chief-crew-manager.md).
import { conversationMessageSchema, CREW_CUBED_SERVICE_HEADERS, findPendingHitl, inboxSchema, pendingQuestions } from '@rerun/contracts'
import { z } from 'zod'

import { HubFailed, HubNotFound } from './hub.js'

type WaitingQuestion = { sessionId: string; toolCallId: string; question: string; choices: string[]; several: boolean }

export type Person = {
    userId: string
    // By Crew Member, the newest question waiting that this person may answer, where one text answers it. What could not be
    // read in time is left out.
    questionsFrom(crewMemberIds: readonly string[]): Promise<Map<string, WaitingQuestion>>
    reply(question: Pick<WaitingQuestion, 'sessionId' | 'toolCallId'>, text: string): Promise<void>
    invite(email: string): Promise<void>
    // The question the card on screen showed, for an answer.
    shown?: Pick<WaitingQuestion, 'sessionId' | 'toolCallId'>
}

const TIMEOUT_MS = 20_000
// The apps wait 20 seconds for their list, which holds other cards too.
const READ_TIMEOUT_MS = 4_000
// The hub's own app routes answer `{ error, code }`, not the organization API's nested error.
const refusalCode = z.looseObject({ code: z.string() })

export function personOf(session: { origin: string; token: string; workspaceId: number; userId: string; send: typeof fetch; shown?: Person['shown'] }): Person {
    const call = async (method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> => {
        const res = await session.send(new URL(path, session.origin), {
            method,
            headers: { authorization: `Bearer ${session.token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(session.workspaceId), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(method === 'GET' ? READ_TIMEOUT_MS : TIMEOUT_MS),
        })
        const data: unknown = await res.json().catch(() => null)
        if (res.ok) return data
        if (res.status === 404) throw new HubNotFound(data)
        throw new HubFailed(res.status, refusalCode.safeParse(data).data?.code, 'Crew Cubed could not reach your workspace. Try again in a moment.')
    }
    return {
        userId: session.userId,
        shown: session.shown,
        async questionsFrom(crewMemberIds) {
            const { items } = inboxSchema.parse(await call('GET', '/api/v1/inbox'))
            const newestFirst = items.filter(item => item.status === 'awaiting_question').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            const found = await Promise.all(
                [...new Set(crewMemberIds)].map(async (id): Promise<[string, WaitingQuestion][]> => {
                    const sessionId = newestFirst.find(item => item.agentId === id)?.sessionId
                    if (!sessionId) return []
                    const messages = z.array(conversationMessageSchema).safeParse(await call('GET', `/api/v1/conversations/${encodeURIComponent(sessionId)}/messages`).catch(() => null))
                    const pending = messages.success ? findPendingHitl(messages.data) : null
                    if (pending?.kind !== 'question') return []
                    const questions = pendingQuestions(pending.input)
                    const [only] = questions
                    if (!only || questions.length > 1) return []
                    const choices = only.options.map(({ label, description }) => (description ? `${label}: ${description}` : label))
                    return [[id, { sessionId, toolCallId: pending.toolCallId, question: only.question, choices, several: only.multiple === true }]]
                }),
            )
            return new Map(found.flat())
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

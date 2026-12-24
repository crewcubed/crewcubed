// What an admin's Approve does in their own name, with the session their app sent and never our key: their rights and the
// workspace's rules are the hub's to check (docs/crew-cubed/designs/chief-crew-manager.md).
import { conversationMessageSchema, conversationSchema, CREW_CUBED_SERVICE_HEADERS, findPendingHitl, inboxSchema, pendingApprovals, pendingQuestions, type HitlKind, type InboxStatus } from '@rerun/contracts'
import { z } from 'zod'

import { clearlyRefused } from './chief-partly.js'
import { HubFailed, HubNotFound } from './hub.js'

type InChat = { sessionId: string; toolCallId: string }
type WaitingQuestion = InChat & { question: string; choices: string[]; several: boolean }
type WaitingApproval = InChat & { asks: { action: string; detail?: string }[] }
type OldChat = { id: string; title: string }
type OldChats = { memberId: string; olderThanDays: number }

// What a personal card showed beside what Chief asked (lib/chief-questions.ts): an approval of it touches exactly this.
export type Shown = ({ kind: 'question' | 'approval' } & InChat) | { kind: 'chats'; chats: string[] }

export type Person = {
    userId: string
    // By Crew Member, the newest question waiting that this person may answer, where one text answers it. What could not be
    // read in time is left out.
    questionsFrom(crewMemberIds: readonly string[]): Promise<Map<string, WaitingQuestion>>
    // The same for an approval.
    approvalsFrom(crewMemberIds: readonly string[]): Promise<Map<string, WaitingApproval>>
    reply(question: InChat, text: string): Promise<void>
    decide(approval: InChat, yes: boolean): Promise<void>
    // Finished chats with a Crew Member this person sees and nobody used for that long, the newest first.
    oldChats(asked: OldChats): Promise<OldChat[]>
    // Those of `chats` that are still old and finished. `unclear`: one of those left got no clear answer.
    archive(asked: OldChats, chats: readonly string[]): Promise<{ archived: number; left: number; unclear: boolean }>
    invite(email: string): Promise<void>
    deleteMember(crewMemberId: string): Promise<void>
    deleteSaved(entryId: string): Promise<void>
    shown?: Shown
}

const TIMEOUT_MS = 20_000
const DELETE_TIMEOUT_MS = 60_000
// The hub tries a busy workspace again for about 25 seconds before it answers.
const REPLY_TIMEOUT_MS = 45_000
// The apps wait 20 seconds for their list, which holds other cards too.
const READ_TIMEOUT_MS = 4_000
const LIST_LIMIT = 100
const ARCHIVE_AT_ONCE = 5
const DAY_MS = 24 * 60 * 60 * 1000
// The hub's own app routes answer `{ error, code }`, not the organization API's nested error.
const refusalCode = z.looseObject({ code: z.string() })

export function personOf(session: { origin: string; token: string; workspaceId: number; userId: string; send: typeof fetch; shown?: Shown }): Person {
    const call = async (method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, timeoutMs = method === 'GET' ? READ_TIMEOUT_MS : method === 'DELETE' ? DELETE_TIMEOUT_MS : TIMEOUT_MS): Promise<unknown> => {
        const res = await session.send(new URL(path, session.origin), {
            method,
            headers: { authorization: `Bearer ${session.token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(session.workspaceId), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
        })
        const data: unknown = await res.json().catch(() => null)
        if (res.ok) return data
        if (res.status === 404) throw new HubNotFound(data)
        throw new HubFailed(res.status, refusalCode.safeParse(data).data?.code, 'Crew Cubed could not reach your workspace. Try again in a moment.')
    }
    const chat = (id: string) => `/api/v1/conversations/${encodeURIComponent(id)}`

    // The newest card of one kind each Crew Member left waiting on this person.
    async function waiting<T>(crewMemberIds: readonly string[], status: InboxStatus, kind: HitlKind, read: (input: Record<string, unknown>) => T | null): Promise<Map<string, InChat & T>> {
        const { items } = inboxSchema.parse(await call('GET', '/api/v1/inbox'))
        const newestFirst = items.filter(item => item.status === status).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        const found = await Promise.all(
            [...new Set(crewMemberIds)].map(async (id): Promise<[string, InChat & T][]> => {
                const sessionId = newestFirst.find(item => item.agentId === id)?.sessionId
                if (!sessionId) return []
                const messages = z.array(conversationMessageSchema).safeParse(await call('GET', `${chat(sessionId)}/messages`).catch(() => null))
                const pending = messages.success ? findPendingHitl(messages.data) : null
                const asked = pending?.kind === kind ? read(pending.input) : null
                return pending && asked ? [[id, { ...asked, sessionId, toolCallId: pending.toolCallId }]] : []
            }),
        )
        return new Map(found.flat())
    }

    async function oldChats({ memberId, olderThanDays }: OldChats): Promise<OldChat[]> {
        const before = new Date(Date.now() - olderThanDays * DAY_MS).toISOString()
        const list = z.array(conversationSchema).parse(await call('GET', `/api/v1/agents/${encodeURIComponent(memberId)}/conversations?${new URLSearchParams({ before, limit: String(LIST_LIMIT) })}`))
        // A chat that waits, works or stopped on an error is not finished, and General is never archived.
        return list.flatMap(({ id, title, status, kind, updatedAt, archivedAt }) => (id && status === 'idle' && kind === 'thread' && !archivedAt && Date.parse(updatedAt) < Date.parse(before) ? [{ id, title }] : []))
    }

    return {
        userId: session.userId,
        shown: session.shown,
        questionsFrom: ids =>
            waiting(ids, 'awaiting_question', 'question', input => {
                const [only, ...others] = pendingQuestions(input)
                if (!only || others.length) return null
                return { question: only.question, choices: only.options.map(({ label, description }) => (description ? `${label}: ${description}` : label)), several: only.multiple === true }
            }),
        approvalsFrom: ids => waiting(ids, 'awaiting_approval', 'approval', input => ({ asks: pendingApprovals(input) })),
        async reply({ sessionId, toolCallId }, text) {
            await call('POST', `${chat(sessionId)}/reply`, { action: 'reply', toolCallId, text }, REPLY_TIMEOUT_MS)
        },
        async decide({ sessionId, toolCallId }, yes) {
            await call('POST', `${chat(sessionId)}/reply`, { action: yes ? 'approve' : 'deny', toolCallId }, REPLY_TIMEOUT_MS)
        },
        oldChats,
        async archive(asked, chats) {
            const still = new Set((await oldChats(asked)).map(({ id }) => id))
            const wanted = chats.filter(id => still.has(id))
            let archived = 0
            let unclear = false
            for (let i = 0; i < wanted.length; i += ARCHIVE_AT_ONCE) {
                const answers = await Promise.allSettled(wanted.slice(i, i + ARCHIVE_AT_ONCE).map(id => call('POST', `${chat(id)}/archive`)))
                archived += answers.filter(answer => answer.status === 'fulfilled').length
                unclear ||= answers.some(answer => answer.status === 'rejected' && !clearlyRefused(answer.reason))
            }
            return { archived, left: wanted.length - archived, unclear }
        },
        async invite(email) {
            // The answer holds the invitation's link: it goes nowhere.
            await call('POST', '/api/v1/members/invites', { email })
        },
        async deleteMember(crewMemberId) {
            await call('DELETE', `/api/v1/agents/${encodeURIComponent(crewMemberId)}`)
        },
        async deleteSaved(entryId) {
            await call('DELETE', `/api/v1/vault/${encodeURIComponent(entryId)}`)
        },
    }
}

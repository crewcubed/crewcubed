// An answer Chief relays: each admin sees it only beside the question that waits on them, read with their own session
// (docs/crew-cubed/designs/chief-crew-manager.md). Such a card has an id of its own for that person and that question, so
// one more question makes another card and an approval always answers the one that was on screen.
import { createHash } from 'node:crypto'
import type { ChiefRequest } from '@rerun/contracts'
import { z } from 'zod'

import { ANSWER_LIFE_SECONDS, waitingAnswers, type RequestStore } from './chief-requests.js'
import { LONG, row } from './chief-text.js'
import type { Person } from './person.js'

const viewSchema = z.object({ requestId: z.string(), userId: z.string(), sessionId: z.string(), toolCallId: z.string() })
export type QuestionView = z.infer<typeof viewSchema>

const viewKey = (workspaceId: number, id: string) => `chiefview:v1:${workspaceId}:${id}`

const read = (label: string, value: string) => row(label, value, value.length > LONG)

export async function questionCards(store: RequestStore, person: Person): Promise<ChiefRequest[]> {
    const answers = await waitingAnswers(store)
    // Chats that cannot be read must not hide the other cards.
    const questions = await person.questionsFrom(answers.map(({ memberId }) => memberId)).catch(() => new Map<string, never>())
    const cards = await Promise.all(
        answers.map(async ({ request, memberId }): Promise<ChiefRequest | null> => {
            const question = questions.get(memberId)
            if (!question) return null
            const view: QuestionView = { requestId: request.id, userId: person.userId, sessionId: question.sessionId, toolCallId: question.toolCallId }
            const id = createHash('sha256').update(JSON.stringify(Object.values(view))).digest('hex').slice(0, 32)
            await store.redis(['SET', viewKey(store.workspaceId, id), JSON.stringify(view), 'EX', ANSWER_LIFE_SECONDS])
            const asked = [read('It asks', question.question), ...(question.choices.length ? [read(question.several ? 'Choices, one or more' : 'Choices', question.choices.join('\n'))] : [])]
            return { ...request, id, rows: [...request.rows.slice(0, 2), ...asked, ...request.rows.slice(2)] }
        }),
    )
    return cards.filter(card => card !== null)
}

export async function viewOf(store: RequestStore, id: string, userId: string): Promise<QuestionView | null> {
    const raw = await store.redis(['GET', viewKey(store.workspaceId, id)])
    if (typeof raw !== 'string') return null
    const view = viewSchema.safeParse(JSON.parse(raw))
    return view.success && view.data.userId === userId ? view.data : null
}

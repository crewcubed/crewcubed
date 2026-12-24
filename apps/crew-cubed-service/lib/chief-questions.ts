// The personal cards: an answer Chief relays, an approval a Crew Member waits for, and somebody's old chats. Each admin sees
// one only beside what is theirs, read with their own session (docs/crew-cubed/designs/chief-crew-manager.md). Such a card
// has an id of its own for that person and what it showed, so one more question makes another card and an approval always
// answers what was on screen.
import { createHash } from 'node:crypto'
import type { ChiefRequest } from '@rerun/contracts'
import { z } from 'zod'

import type { ArchiveInput } from './chief-next-changes.js'
import { ANSWER_LIFE_SECONDS, waitingPersonal, type PersonalKind, type RequestStore } from './chief-requests.js'
import { LONG, row, visible } from './chief-text.js'
import type { Person, Shown } from './person.js'

const CHATS_MAX = 20

const inChat = { sessionId: z.string(), toolCallId: z.string() }
const shownSchema = z.discriminatedUnion('kind', [z.object({ kind: z.enum(['question', 'approval']), ...inChat }), z.object({ kind: z.literal('chats'), chats: z.array(z.string()) })])
const viewSchema = z.object({ requestId: z.string(), userId: z.string(), shown: shownSchema })
export type PersonalView = z.infer<typeof viewSchema>

const viewKey = (workspaceId: number, id: string) => `chiefview:v1:${workspaceId}:${id}`

const read = (label: string, value: string) => row(label, value, value.length > LONG)

type Asked = Awaited<ReturnType<typeof waitingPersonal>>[number]
type Beside = { shown: Shown; rows: ChiefRequest['rows'] }
type Reader = (person: Person, asked: Asked[]) => Promise<(asked: Asked) => Beside | null>

const memberOf = ({ input }: Asked) => z.looseObject({ memberId: z.string() }).parse(input).memberId

const READERS: Record<PersonalKind, Reader> = {
    async answerQuestion(person, asked) {
        const questions = await person.questionsFrom(asked.map(memberOf))
        return each => {
            const found = questions.get(memberOf(each))
            if (!found) return null
            const { question, choices, several, sessionId, toolCallId } = found
            return { shown: { kind: 'question', sessionId, toolCallId }, rows: [read('It asks', question), ...(choices.length ? [read(several ? 'Choices, one or more' : 'Choices', choices.join('\n'))] : [])] }
        }
    },
    async answerApproval(person, asked) {
        const approvals = await person.approvalsFrom(asked.map(memberOf))
        return each => {
            const found = approvals.get(memberOf(each))
            // Text nobody can see, or that reads in another order, is answered in the chat.
            if (!found || !found.asks.every(({ action, detail }) => visible(action) && visible(detail ?? ''))) return null
            const { asks, sessionId, toolCallId } = found
            const place = (index: number) => (asks.length > 1 ? ` (${index + 1} of ${asks.length})` : '')
            return { shown: { kind: 'approval', sessionId, toolCallId }, rows: asks.flatMap(({ action, detail }, index) => [read(`It wants to${place(index)}`, action), ...(detail ? [read(`Details${place(index)}`, detail)] : [])]) }
        }
    },
    async archiveChats(person, asked) {
        const lists = new Map(await Promise.all(asked.map(async (each): Promise<[string, { id: string; title: string }[]]> => [each.request.id, await person.oldChats(each.input as ArchiveInput).catch(() => [])])))
        return each => {
            const old = lists.get(each.request.id) ?? []
            if (!old.length) return null
            const chats = old.slice(0, CHATS_MAX)
            const title = (text: string) => (visible(text) && text.trim() ? text.trim().replace(/\s+/g, ' ') : 'A chat without a readable name')
            return { shown: { kind: 'chats', chats: chats.map(({ id }) => id) }, rows: [row(old.length > chats.length ? `The first ${chats.length} of your old chats` : 'Chats', chats.map(chat => title(chat.title)).join('\n'), chats.length > 5)] }
        }
    },
}

export async function personalCards(store: RequestStore, person: Person): Promise<ChiefRequest[]> {
    const asked = await waitingPersonal(store)
    const cards = await Promise.all(
        (Object.keys(READERS) as PersonalKind[]).map(async kind => {
            const mine = asked.filter(each => each.kind === kind)
            if (!mine.length) return []
            // Chats that cannot be read must not hide the other cards.
            const besideOf = await READERS[kind](person, mine).catch(() => () => null)
            return Promise.all(
                mine.map(async (each): Promise<ChiefRequest[]> => {
                    const beside = besideOf(each)
                    if (!beside) return []
                    const view: PersonalView = { requestId: each.request.id, userId: person.userId, shown: beside.shown }
                    const id = createHash('sha256').update(JSON.stringify(view)).digest('hex').slice(0, 32)
                    await store.redis(['SET', viewKey(store.workspaceId, id), JSON.stringify(view), 'EX', ANSWER_LIFE_SECONDS])
                    return [{ ...each.request, id, rows: [...each.request.rows.slice(0, 2), ...beside.rows, ...each.request.rows.slice(2)] }]
                }),
            )
        }),
    )
    return cards.flat(2)
}

export async function viewOf(store: RequestStore, id: string, userId: string): Promise<PersonalView | null> {
    const raw = await store.redis(['GET', viewKey(store.workspaceId, id)])
    if (typeof raw !== 'string') return null
    const view = viewSchema.safeParse(JSON.parse(raw))
    return view.success && view.data.userId === userId ? view.data : null
}

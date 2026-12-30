// Crew Collab asks one thing while somebody's apps are closed: do they still belong to this workspace, and as what
// (`POST /v1/collab/person`)? It holds a key of its own that opens this question and nothing else, never an
// organization key. A `none` takes somebody's access away over there, so a doubt is always an error, never a `none`.
import { createHash, timingSafeEqual } from 'node:crypto'

import { z } from 'zod'

import { ServiceError } from './errors.js'
import { parse } from './handlers.js'
import type { OrgCall } from './hub.js'
import { activeWorkspace, bearerOf } from './identity.js'

// A shorter key is taken for a mistake: the question stays closed.
const MIN_KEY_LENGTH = 32

// Crew Collab asks about everybody at once, and the organization key has 120 calls a minute for the whole service.
const KEPT_MS = 60_000
// A call that failed is not made again for each of the people asked about.
const FAILED_MS = 15_000

const questionSchema = z.strictObject({ workspaceId: z.number().int().positive(), userId: z.guid() })
const membersAnswer = z.object({ members: z.array(z.object({ userId: z.string(), role: z.enum(['admin', 'member']) })) })
const teamAnswer = z.object({ members: z.array(z.object({ userId: z.string() })).min(1) })

type CollabRole = 'admin' | 'member' | 'none'
export type CollabPerson = { workspaceId: number; userId: string; role: CollabRole }
export type Kept = Map<string, { until: number; answer: Promise<unknown> }>

const digest = (text: string) => createHash('sha256').update(text).digest()

export const collabKeyIsSet = (key: string | undefined): key is string => !!key && key.length >= MIN_KEY_LENGTH

export function requireCollabKey(req: Request, key: string): void {
    const given = bearerOf(req)
    if (!given || !timingSafeEqual(digest(given), digest(key))) throw new ServiceError('unauthenticated', 'This key does not open this.')
}

// Several questions at once share one call.
function keep<T>(kept: Kept, name: string, now: number, read: () => Promise<T>): Promise<T> {
    for (const [key, entry] of kept) if (entry.until <= now) kept.delete(key)
    const known = kept.get(name)
    if (known) return known.answer as Promise<T>
    const answer = read()
    const entry = { until: now + KEPT_MS, answer }
    kept.set(name, entry)
    answer.catch(() => {
        entry.until = now + FAILED_MS
    })
    return answer
}

const uncertain = () => new ServiceError('hubUnavailable', 'Crew Cubed could not read who belongs to this workspace. Try again in a moment.')

function certain<T>(schema: z.ZodType<T>, answer: unknown): T {
    const read = schema.safeParse(answer)
    if (!read.success) throw uncertain()
    return read.data
}

export async function collabPerson(org: OrgCall, kept: Kept, body: unknown, now = Date.now()): Promise<CollabPerson> {
    const { workspaceId, userId } = parse(questionSchema, body)
    const [members, team] = await Promise.all([
        keep(kept, `workspace:${workspaceId}`, now, async () => {
            await activeWorkspace(org, workspaceId)
            return certain(membersAnswer, await org('listWorkspaceMembers', { params: { workspaceId } })).members
        }),
        keep(kept, 'team', now, async () => certain(teamAnswer, await org('listTeam')).members),
    ])
    const isPerson = (member: { userId: string }) => member.userId.toLowerCase() === userId.toLowerCase()
    // The hub leaves our own team out of a workspace's members, and counts them as admins of it.
    const role: CollabRole = team.some(isPerson) ? 'admin' : (members.find(isPerson)?.role ?? 'none')
    // A workspace of our own team alone lists nobody, and so does an answer gone wrong: only a `none` needs the difference.
    if (role === 'none' && !members.length) throw uncertain()
    return { workspaceId, userId, role }
}

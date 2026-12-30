// The Depts. an admin picked for somebody they invite (Jason, 2026-12-23, docs/crew-cubed/invite-depts.md). The hub's
// invitation knows only "every Dept." or "none yet", so the picks wait here, by address, and are given with the
// organization key once the person is in. One hash per workspace, and an index of the workspaces that have any.
import { inviteDeptsSchema, memberInvitationSchema, type InviteDepts, type SavedInviteDepts, type SentInvitation } from '@rerun/contracts'
import { z } from 'zod'

import { listBoxes } from './depts.js'
import { ServiceError } from './errors.js'
import { HubFailed, HubNotFound, type OrgCall } from './hub.js'
import { requireAdmin, type Caller } from './identity.js'
import { invite } from './invite-email.js'
import type { KvCommand } from './kv.js'
import type { SendMail } from './signup-email.js'

type Org = OrgCall<'listBoxes' | 'listBoxMembers' | 'listWorkspaceMembers' | 'setBoxMemberAccess' | 'addWorkspaceMember' | 'getWorkspace'>

const ALREADY_IN = 'This person is already in your workspace. Set their Depts. in the desktop app: Settings, then Members.'
const INDEX = 'invite-depts:v1:workspaces'
const picksKey = (workspaceId: number) => `invite-depts:v1:${workspaceId}`
// The picks are saved just before the invitation goes out: a sweep in between must not drop them.
const UNSENT_SECONDS = 60 * 60

const pickSchema = z.object({ deptIds: z.array(z.string()), at: z.number() })
type Pick = z.infer<typeof pickSchema>

const peopleAnswer = z.object({
    members: z.array(z.object({ userId: z.string(), email: z.string().nullable(), role: z.string(), boxScope: z.string() })),
    invitations: z.array(z.object({ email: z.string() })),
})
const deptPeopleAnswer = z.object({ members: z.array(z.object({ userId: z.string(), access: z.string() })) })

const peopleOf = async (org: Org, workspaceId: number) => peopleAnswer.parse(await org('listWorkspaceMembers', { params: { workspaceId } }))
const sameAddress = (a: string | null, b: string) => a?.trim().toLowerCase() === b

async function readPicks(kv: KvCommand, workspaceId: number): Promise<Map<string, Pick>> {
    const flat = await kv(['HGETALL', picksKey(workspaceId)])
    const picks = new Map<string, Pick>()
    if (!Array.isArray(flat)) return picks
    for (let i = 0; i + 1 < flat.length; i += 2) {
        try {
            picks.set(String(flat[i]), pickSchema.parse(JSON.parse(String(flat[i + 1]))))
        } catch {
            await kv(['HDEL', picksKey(workspaceId), String(flat[i])])
        }
    }
    return picks
}

export async function inviteDepts(org: Org, kv: KvCommand, caller: Caller): Promise<InviteDepts> {
    if (!caller.admin) return { admin: false, depts: [], picks: [] }
    const [boxes, picks] = await Promise.all([listBoxes(org, caller.workspaceId), readPicks(kv, caller.workspaceId)])
    return { admin: true, depts: boxes.map(({ id, name }) => ({ id, name })), picks: [...picks].map(([email, { deptIds }]) => ({ email, deptIds })) }
}

export async function saveInviteDepts(org: Org, kv: KvCommand, caller: Caller, body: unknown, now = Math.floor(Date.now() / 1000)): Promise<SavedInviteDepts> {
    requireAdmin(caller)
    const input = inviteDeptsSchema.safeParse(body)
    if (!input.success) throw new ServiceError('badInput', input.error.issues[0]?.message ?? 'The request is not valid.')
    const { email } = input.data
    const deptIds = [...new Set(input.data.deptIds)]
    if (deptIds.length === 0) {
        await kv(['HDEL', picksKey(caller.workspaceId), email])
        return { email, deptIds }
    }
    const [boxes, people] = await Promise.all([listBoxes(org, caller.workspaceId), peopleOf(org, caller.workspaceId)])
    if (deptIds.some(id => !boxes.some(box => box.id === id))) throw new ServiceError('deptNotFound', 'One of these Depts. no longer exists.')
    if (people.members.some(member => sameAddress(member.email, email))) throw new ServiceError('badInput', ALREADY_IN)
    await kv(['HSET', picksKey(caller.workspaceId), email, JSON.stringify({ deptIds, at: now } satisfies Pick)])
    await kv(['HSET', INDEX, String(caller.workspaceId), '1'])
    return { email, deptIds }
}

// The phone's invitation: its hub call takes an address only and gives every Dept., so the organization key sends it,
// as a Member and in the brand's name. The picks are kept first: an invitation never goes out without them.
export async function inviteMember(org: Org, kv: KvCommand, sendMail: SendMail | null, caller: Caller, body: unknown, now?: number): Promise<SentInvitation> {
    requireAdmin(caller)
    const input = memberInvitationSchema.safeParse(body)
    if (!input.success) throw new ServiceError('badInput', input.error.issues[0]?.message ?? 'The request is not valid.')
    const { email, deptIds } = input.data
    if ((await peopleOf(org, caller.workspaceId)).members.some(member => sameAddress(member.email, email))) throw new ServiceError('badInput', ALREADY_IN)
    const saved = await saveInviteDepts(org, kv, caller, { email, deptIds: deptIds ?? [] }, now)
    try {
        await invite(org, kv, sendMail, caller.workspaceId, { email, role: 'member', boxScope: deptIds === null ? 'all' : 'assigned' })
    } catch (err) {
        if (err instanceof HubFailed && err.reason === 'seatLimit') throw new ServiceError('badInput', 'Your workspace has no place left for another person.')
        throw err
    }
    return { email, deptIds: deptIds === null ? null : saved.deptIds }
}

export type GivenDepts = { given: number; waiting: number; dropped: number; failed: number }

// Gives what was picked to whoever has joined. A level an admin set meanwhile is kept, and picks go with their
// invitation: withdrawn, answered with every Dept. or joined as an admin, nothing is left to give.
export async function giveInviteDepts(org: Org, kv: KvCommand, workspaceId: number, now = Math.floor(Date.now() / 1000)): Promise<GivenDepts> {
    const result: GivenDepts = { given: 0, waiting: 0, dropped: 0, failed: 0 }
    const picks = await readPicks(kv, workspaceId)
    if (picks.size === 0) return result
    const people = await peopleOf(org, workspaceId)
    for (const [email, pick] of picks) {
        const member = people.members.find(person => sameAddress(person.email, email))
        if (!member) {
            if (now - pick.at < UNSENT_SECONDS || people.invitations.some(invitation => sameAddress(invitation.email, email))) {
                result.waiting++
                continue
            }
            result.dropped++
        } else if (member.role === 'admin' || member.boxScope !== 'assigned') result.dropped++
        else {
            try {
                for (const deptId of pick.deptIds) await giveDept(org, workspaceId, deptId, member.userId)
            } catch (err) {
                // Kept for the next run, and nobody else's waits on it.
                result.failed++
                console.error('[crew-cubed-service] invite depts not given', workspaceId, err instanceof Error ? err.message : err)
                continue
            }
            result.given++
        }
        await kv(['HDEL', picksKey(workspaceId), email])
    }
    return result
}

async function giveDept(org: Org, workspaceId: number, deptId: string, userId: string): Promise<void> {
    try {
        const { members } = deptPeopleAnswer.parse(await org('listBoxMembers', { params: { workspaceId, boxId: deptId } }))
        if (members.some(person => person.userId === userId && person.access !== 'none')) return
        await org('setBoxMemberAccess', { params: { workspaceId, boxId: deptId, userId }, body: { access: 'use' } })
    } catch (err) {
        // A Dept. deleted since, or a role that reaches every Dept. already: nothing to give, now or later.
        if (err instanceof HubNotFound || (err instanceof HubFailed && err.status >= 400 && err.status < 500 && err.status !== 401 && err.status !== 403 && err.status !== 429)) return
        throw err
    }
}

export async function sweepInviteDepts(org: Org, kv: KvCommand): Promise<GivenDepts> {
    const total: GivenDepts = { given: 0, waiting: 0, dropped: 0, failed: 0 }
    const flat = await kv(['HGETALL', INDEX])
    const workspaces = Array.isArray(flat) ? flat.filter((_, i) => i % 2 === 0).map(Number) : []
    for (const workspaceId of workspaces) {
        try {
            const { given, waiting, dropped, failed } = await giveInviteDepts(org, kv, workspaceId)
            total.given += given
            total.waiting += waiting
            total.dropped += dropped
            total.failed += failed
        } catch (err) {
            total.failed++
            console.error('[crew-cubed-service] invite depts not given', workspaceId, err instanceof Error ? err.message : err)
        }
    }
    return total
}

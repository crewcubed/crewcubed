import { describe, expect, it } from 'vitest'

import { HubFailed, HubNotFound, type OrgCall } from './hub.js'
import { giveInviteDepts, inviteDepts, inviteMember, saveInviteDepts, sweepInviteDepts } from './invite-depts.js'

const ADMIN = { workspaceId: 7, userId: 'u1', admin: true }
const NOW = 1_800_000_000
type Member = { userId: string; email: string | null; role: string; boxScope: string }

function world({ members = [] as Member[], invitations = [] as string[], access = {} as Record<string, string>, fail = {} as Record<string, unknown> } = {}) {
    const hashes = new Map<string, Map<string, string>>()
    const given: string[] = []
    const sent: unknown[] = []
    const kv = async (command: (string | number)[]) => {
        const [name, key, field, value] = command.map(String)
        const hash = hashes.get(key as string) ?? new Map<string, string>()
        if (name === 'HGETALL') return [...hash].flat()
        if (name === 'HDEL') return hash.delete(field as string) ? 1 : 0
        hashes.set(key as string, hash.set(field as string, value as string))
        return 1
    }
    const org = (async (operation, input) => {
        const { boxId, userId } = (input?.params ?? {}) as { boxId: string; userId: string }
        if (operation === 'listBoxes') return { boxes: [{ id: 'sales', name: 'Sales', coworkerCount: 1 }, { id: 'hr', name: 'HR', coworkerCount: 0 }] }
        if (operation === 'listWorkspaceMembers') return { members, invitations: invitations.map(email => ({ email })) }
        if (operation === 'listBoxMembers') return { members: Object.entries(access).flatMap(([key, level]) => (key.startsWith(`${boxId}:`) ? [{ userId: key.split(':')[1], access: level }] : [])) }
        if (operation === 'addWorkspaceMember') {
            if (fail.invite) throw fail.invite
            return sent.push(input?.body)
        }
        if (fail[boxId]) throw fail[boxId]
        given.push(`${boxId}:${userId}:${(input?.body as { access: string }).access}`)
    }) as OrgCall
    return { kv, org, given, sent, members, invitations }
}
const joined = (over: Partial<Member> = {}): Member => ({ userId: 'new', email: 'Ann@shop.com', role: 'member', boxScope: 'assigned', ...over })
const pick = (w: ReturnType<typeof world>, deptIds: string[], email = 'ann@shop.com') => saveInviteDepts(w.org, w.kv, ADMIN, { email, deptIds }, NOW)

describe('Depts. picked in an invitation', () => {
    it('waits while the invitation is out, then gives every picked Dept. once', async () => {
        const w = world({ invitations: ['ann@shop.com'] })
        await pick(w, ['sales', 'hr'], ' Ann@Shop.com ')
        expect((await inviteDepts(w.org, w.kv, ADMIN)).picks).toEqual([{ email: 'ann@shop.com', deptIds: ['sales', 'hr'] }])
        expect(await giveInviteDepts(w.org, w.kv, 7, NOW + 90_000)).toMatchObject({ waiting: 1, given: 0 })
        w.invitations.length = 0
        w.members.push(joined())
        expect(await sweepInviteDepts(w.org, w.kv)).toMatchObject({ given: 1, failed: 0 })
        expect(w.given).toEqual(['sales:new:use', 'hr:new:use'])
        expect(await sweepInviteDepts(w.org, w.kv)).toMatchObject({ given: 0 })
    })

    it('keeps a level an admin set meanwhile', async () => {
        const w = world({ access: { 'sales:new': 'manage' } })
        await pick(w, ['sales', 'hr'])
        w.members.push(joined())
        await giveInviteDepts(w.org, w.kv, 7, NOW)
        expect(w.given).toEqual(['hr:new:use'])
    })

    it.each([joined({ role: 'admin' }), joined({ boxScope: 'all' })])('gives nothing to somebody who has every Dept.', async member => {
        const w = world()
        await pick(w, ['sales'])
        w.members.push(member)
        expect(await giveInviteDepts(w.org, w.kv, 7, NOW)).toMatchObject({ dropped: 1 })
        expect(w.given).toEqual([])
    })

    it('forgets the picks of a withdrawn invitation, but not of one about to go out', async () => {
        const w = world()
        await pick(w, ['sales'])
        expect(await giveInviteDepts(w.org, w.kv, 7, NOW + 60)).toMatchObject({ waiting: 1 })
        expect(await giveInviteDepts(w.org, w.kv, 7, NOW + 3601)).toMatchObject({ dropped: 1 })
    })

    it('clears the picks when none is chosen', async () => {
        const w = world()
        await pick(w, ['sales'])
        await pick(w, [])
        expect((await inviteDepts(w.org, w.kv, ADMIN)).picks).toEqual([])
    })

    it('passes over a Dept. that is gone and tries again when the hub fails, without holding up others', async () => {
        const w = world({ fail: { hr: new HubNotFound(null) } })
        await pick(w, ['hr', 'sales'])
        w.members.push(joined())
        expect(await giveInviteDepts(w.org, w.kv, 7, NOW)).toMatchObject({ given: 1 })
        expect(w.given).toEqual(['sales:new:use'])

        const down = world({ fail: { hr: new HubFailed(502, undefined, 'x') } })
        await pick(down, ['hr'])
        await pick(down, ['sales'], 'bob@shop.com')
        down.members.push(joined(), joined({ userId: 'bob', email: 'bob@shop.com' }))
        expect(await giveInviteDepts(down.org, down.kv, 7, NOW)).toMatchObject({ failed: 1, given: 1 })
        expect((await inviteDepts(down.org, down.kv, ADMIN)).picks.map(p => p.email)).toEqual(['ann@shop.com'])
    })

    it('refuses a member, a Dept. that is not there, somebody already in, and no address', async () => {
        const w = world({ members: [joined()] })
        await expect(saveInviteDepts(w.org, w.kv, { ...ADMIN, admin: false }, { email: 'a@b.co', deptIds: ['sales'] })).rejects.toMatchObject({ code: 'notAdmin' })
        await expect(pick(w, ['gone'], 'bob@shop.com')).rejects.toMatchObject({ code: 'deptNotFound' })
        await expect(pick(w, ['sales'])).rejects.toMatchObject({ code: 'badInput' })
        await expect(pick(w, ['sales'], 'nobody')).rejects.toMatchObject({ code: 'badInput' })
        expect(await inviteDepts(w.org, w.kv, { ...ADMIN, admin: false })).toEqual({ admin: false, depts: [], picks: [] })
    })
})

describe("the phone's invitation", () => {
    it('sends the invitation without any Dept. and keeps the picks', async () => {
        const w = world()
        expect(await inviteMember(w.org, w.kv, null, ADMIN, { email: ' Ann@Shop.com', deptIds: ['hr'] }, NOW)).toEqual({ email: 'ann@shop.com', deptIds: ['hr'] })
        expect(w.sent).toEqual([{ email: 'ann@shop.com', role: 'member', boxScope: 'assigned', notify: true }])
        expect((await inviteDepts(w.org, w.kv, ADMIN)).picks).toEqual([{ email: 'ann@shop.com', deptIds: ['hr'] }])
    })

    it('opens every Dept. or none, and forgets earlier picks', async () => {
        const w = world()
        await pick(w, ['sales'])
        await inviteMember(w.org, w.kv, null, ADMIN, { email: 'ann@shop.com', deptIds: null })
        await inviteMember(w.org, w.kv, null, ADMIN, { email: 'bob@shop.com', deptIds: [] })
        expect(w.sent).toMatchObject([{ boxScope: 'all' }, { boxScope: 'assigned' }])
        expect((await inviteDepts(w.org, w.kv, ADMIN)).picks).toEqual([])
    })

    it('sends nothing for a member, a missing Dept., somebody already in or a request with no choice', async () => {
        const w = world({ members: [joined()] })
        await expect(inviteMember(w.org, w.kv, null, { ...ADMIN, admin: false }, { email: 'a@b.co', deptIds: null })).rejects.toMatchObject({ code: 'notAdmin' })
        await expect(inviteMember(w.org, w.kv, null, ADMIN, { email: 'a@b.co', deptIds: ['gone'] })).rejects.toMatchObject({ code: 'deptNotFound' })
        await expect(inviteMember(w.org, w.kv, null, ADMIN, { email: 'ann@shop.com', deptIds: null })).rejects.toMatchObject({ code: 'badInput' })
        await expect(inviteMember(w.org, w.kv, null, ADMIN, { email: 'a@b.co' })).rejects.toMatchObject({ code: 'badInput' })
        expect(w.sent).toEqual([])
    })

    it('says when the workspace is full', async () => {
        const w = world({ fail: { invite: new HubFailed(409, 'seatLimit', 'x') } })
        await expect(inviteMember(w.org, w.kv, null, ADMIN, { email: 'a@b.co', deptIds: null })).rejects.toMatchObject({ message: 'Your workspace has no place left for another person.' })
    })
})

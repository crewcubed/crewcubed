import { afterEach, describe, expect, it, vi } from 'vitest'

import { collabPerson, type Kept } from './collab-person.js'
import { HubBusy, HubNotFound, type OrgCall } from './hub.js'
import { handle } from './router.js'

const ANN = '11111111-1111-4111-8111-111111111111'
const BOB = '22222222-2222-4222-8222-222222222222'
const OURS = '33333333-3333-4333-8333-333333333333'
const GONE = '44444444-4444-4444-8444-444444444444'
const KEY = 'a-made-up-key-for-the-tests-only-0123456789'
const ENV = { HUB_ORIGIN: 'https://hub.test', ORG_KEY_APP: 'org-key', COLLAB_PERSON_KEY: KEY }

type World = { members?: unknown; team?: unknown; status?: string; fail?: Partial<Record<string, Error>> }

function world({ members = [{ userId: ANN, role: 'admin' }, { userId: BOB, role: 'member' }], team = [{ userId: OURS }], status = 'active', fail = {} }: World = {}) {
    const calls: string[] = []
    const org = (async operation => {
        calls.push(operation)
        const failure = fail[operation]
        if (failure) throw failure
        if (operation === 'getWorkspace') return { status }
        if (operation === 'listWorkspaceMembers') return { members }
        return { members: team }
    }) as OrgCall
    const kept: Kept = new Map()
    return { calls, fail, ask: (userId: string, now = 0) => collabPerson(org, kept, { workspaceId: 7, userId }, now) }
}

describe('who belongs to a workspace', () => {
    it.each([
        ['an admin', ANN, 'admin'],
        ['a member', BOB, 'member'],
        ['somebody of our own team, whom the hub leaves out of the members', OURS, 'admin'],
        ['somebody in neither list', GONE, 'none'],
        ['an id written in capitals', ANN.toUpperCase(), 'admin'],
    ])('%s', async (_name, userId, role) => {
        expect(await world().ask(userId)).toEqual({ workspaceId: 7, userId, role })
    })

    it('counts our own team as admins even when the workspace lists them as a member', async () => {
        expect((await world({ team: [{ userId: BOB }] }).ask(BOB)).role).toBe('admin')
    })

    it.each<[string, World]>([
        ['the members are empty', { members: [] }],
        ['our team is empty', { team: [] }],
        ['the members cannot be read', { fail: { listWorkspaceMembers: new Error('down') } }],
        ['our team cannot be read', { fail: { listTeam: new HubBusy(30) } }],
        ['the members answer oddly', { members: [{ userId: ANN, role: 'something new' }] }],
        ['the members are missing', { members: null }],
        ['our team answers oddly', { team: 'nobody' }],
        ['the workspace is not active', { status: 'archived' }],
        ['the workspace is not ours', { fail: { getWorkspace: new HubNotFound(null) } }],
    ])('says nothing when %s', async (_name, broken) => {
        await expect(world(broken).ask(GONE)).rejects.toThrow()
    })

    it('reads the lists once for everybody asked about, and again after a minute', async () => {
        const w = world()
        await Promise.all([w.ask(ANN), w.ask(BOB), w.ask(GONE)])
        await w.ask(OURS, 59_000)
        expect(w.calls).toHaveLength(3)
        await w.ask(OURS, 60_000)
        expect(w.calls).toHaveLength(6)
    })

    it('knows our own team in a workspace that lists nobody else', async () => {
        expect((await world({ members: [] }).ask(OURS)).role).toBe('admin')
        await expect(world({ members: [], team: [] }).ask(OURS)).rejects.toThrow()
    })

    it('makes a call that failed once for everybody asked about, and again soon', async () => {
        const w = world({ fail: { listTeam: new Error('down') } })
        for (const person of [ANN, BOB, GONE]) await expect(w.ask(person)).rejects.toThrow('down')
        expect(w.calls.filter(call => call === 'listTeam')).toHaveLength(1)
        delete w.fail.listTeam
        await expect(w.ask(ANN, 14_000)).rejects.toThrow('down')
        expect((await w.ask(ANN, 15_000)).role).toBe('admin')
    })
})

function fakeHub() {
    const asked: { path: string; auth: string | null }[] = []
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const { pathname } = new URL(String(input))
        asked.push({ path: pathname, auth: new Headers(init?.headers).get('authorization') })
        if (pathname.endsWith('/members')) return Response.json({ members: [{ userId: ANN, email: 'ann@example.com', name: 'Ann Example', role: 'member', roleId: null, roleName: null, boxScope: 'all' }], invitations: [] })
        if (pathname.endsWith('/team')) return Response.json({ members: [{ userId: OURS, email: null, name: null, role: 'owner' }], invitations: [] })
        if (pathname.endsWith('/workspaces/7')) return Response.json({ id: 7, status: 'active' })
        return Response.json({ error: 'Not found' }, { status: 404 })
    }) as typeof fetch
    return { send, asked }
}

const post = (body: unknown, key: string | null = KEY, method = 'POST') =>
    new Request('https://service.test/v1/collab/person', { method, headers: key === null ? {} : { authorization: `Bearer ${key}` }, ...(method === 'GET' ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) })

describe('POST /v1/collab/person', () => {
    afterEach(() => void vi.restoreAllMocks())

    it('answers the key with who, where and as what, and nothing else about them', async () => {
        const hub = fakeHub()
        const res = await handle(post({ workspaceId: 7, userId: ANN }), ENV, hub.send)
        expect(res.status).toBe(200)
        expect(res.headers.get('cache-control')).toBe('no-store')
        expect(await res.json()).toEqual({ workspaceId: 7, userId: ANN, role: 'member' })
        expect(hub.asked.every(call => call.auth === 'Bearer org-key')).toBe(true)
    })

    it.each([
        ['no key', null],
        ['another key', 'b'.repeat(KEY.length)],
        ['a key that only starts right', KEY.slice(0, -1)],
        ['the organization key', 'org-key'],
    ])('refuses %s without asking the hub', async (_name, key) => {
        const hub = fakeHub()
        expect((await handle(post({ workspaceId: 7, userId: ANN }, key), ENV, hub.send)).status).toBe(401)
        expect(hub.asked).toEqual([])
    })

    it.each([
        ['unset', undefined, KEY],
        ['empty', '', ''],
        ['too short to be a key', 'short', 'short'],
    ])('does not exist while its key is %s', async (_name, setting, key) => {
        const hub = fakeHub()
        expect((await handle(post({ workspaceId: 7, userId: ANN }, key), { ...ENV, COLLAB_PERSON_KEY: setting }, hub.send)).status).toBe(404)
        expect(hub.asked).toEqual([])
    })

    it.each([['no JSON', 'hello'], ['no person', { workspaceId: 7 }], ['a workspace in words', { workspaceId: '7', userId: ANN }], ['an id that is a path', { workspaceId: 7, userId: '../team' }], ['a word too many', { workspaceId: 7, userId: ANN, all: true }]])('refuses a question with %s', async (_name, body) => {
        const hub = fakeHub()
        expect((await handle(post(body), ENV, hub.send)).status).toBe(400)
        expect(hub.asked).toEqual([])
    })

    it('opens nothing else', async () => {
        const hub = fakeHub()
        const other = new Request('https://service.test/v1/abilities', { headers: { authorization: `Bearer ${KEY}`, 'x-workspace-id': '7' } })
        expect((await handle(other, ENV, hub.send)).status).toBe(503)
        expect(hub.asked.map(call => call.path)).toEqual(['/api/v1/me'])
        expect((await handle(post(null, KEY, 'GET'), ENV, fakeHub().send)).status).toBe(401)
    })

    it('answers while changes are paused, and not while everything is', async () => {
        const ask = (SERVICE_PAUSED: string) => handle(post({ workspaceId: 7, userId: ANN }), { ...ENV, SERVICE_PAUSED }, fakeHub().send)
        expect((await ask('writes')).status).toBe(200)
        expect((await ask('all')).status).toBe(503)
    })

    it('refuses a workspace that is not ours, and writes nobody down', async () => {
        const written = (['log', 'warn', 'error'] as const).map(name => vi.spyOn(console, name).mockImplementation(() => {}))
        const hub = fakeHub()
        expect((await handle(post({ workspaceId: 8, userId: ANN }), ENV, hub.send)).status).toBe(403)
        await handle(post({ workspaceId: 7, userId: ANN }), ENV, hub.send)
        expect(written.flatMap(log => log.mock.calls)).toEqual([])
    })
})

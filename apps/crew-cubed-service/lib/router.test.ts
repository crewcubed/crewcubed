import { describe, expect, it } from 'vitest'

import { handle, pathOf } from './router.js'

const HUB = 'https://hub.test'
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_test' }

type Box = { id: string; name: string; coworkerCount: number }

function fakeHub({ role = 'admin', workspaceId = 7, ours = true, team = ['u'], boxes = [{ id: 'b1', name: 'Sales', coworkerCount: 2 }] as Box[] }: { role?: string; workspaceId?: number; ours?: boolean; team?: string[]; boxes?: Box[] } = {}) {
    const calls: { method: string; path: string; body?: unknown; auth?: string | null }[] = []
    const state = { boxes: [...boxes] }
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const method = init?.method ?? 'GET'
        const body = init?.body ? JSON.parse(String(init.body)) : undefined
        calls.push({ method, path: url.pathname, body, auth: new Headers(init?.headers).get('authorization') })
        const json = (data: unknown, status = 200) => Response.json(data, { status })
        if (url.pathname === '/api/v1/me') return json({ user: { id: 'u', email: null, name: null, avatarUrl: null }, workspace: { id: workspaceId, name: 'W', iconUrl: null, plan: 'x', subscribed: true, role } })
        const base = '/api/organization/v1'
        if (url.pathname === `${base}/workspaces/7`) return ours ? json({ id: 7 }) : json({ error: 'Not found' }, 404)
        if (url.pathname === `${base}/templates` && method === 'GET')
            return json({ data: [{ id: 't-all', name: 'Sales Crew', description: 'd', coworkers: [{ name: 'Ann', role: 'Rep' }], sourceWorkspaceId: null, reach: { kind: 'all' }, installCount: 0, capturedAt: 'x' }, { id: 't-int', name: 'Internal', description: 'd', coworkers: [], sourceWorkspaceId: null, reach: { kind: 'internal' }, installCount: 0, capturedAt: 'x' }] })
        if (url.pathname === `${base}/workspaces/7/boxes` && method === 'GET') return json({ boxes: state.boxes.map(b => ({ ...b, createdAt: null })) })
        if (url.pathname === `${base}/workspaces/7/boxes` && method === 'POST') {
            state.boxes.push({ id: `b${state.boxes.length + 1}`, name: body.names[0], coworkerCount: 0 })
            return json({}, 201)
        }
        if (url.pathname.startsWith(`${base}/workspaces/7/boxes/`) && method === 'PATCH') return json({})
        if (url.pathname.startsWith(`${base}/workspaces/7/boxes/`) && method === 'DELETE') return json({})
        if (url.pathname === `${base}/team`) return json({ members: team.map(userId => ({ userId, email: null, name: null, role: 'owner' })), invitations: [] })
        if (url.pathname === `${base}/workspaces/7/coworkers/gone` && method === 'PATCH') return json({ error: 'Not found' }, 404)
        if (url.pathname.startsWith(`${base}/workspaces/7/coworkers/`) && method === 'PATCH') return json({ ok: true })
        if (url.pathname === `${base}/templates` && method === 'POST') return json({ id: 't-new', name: body.name, description: body.description, coworkers: [], sourceWorkspaceId: 7, reach: { kind: 'internal' }, installCount: 0, capturedAt: 'x' }, 201)
        if (url.pathname === `${base}/workspaces/7/templates`) return json({ installed: [{ templateId: body.templates[0].id, coworkerIds: ['c1'], alreadyInstalled: false }] })
        return json({ error: 'unexpected' }, 500)
    }) as typeof fetch
    return { send, calls }
}

const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = { authorization: 'Bearer user-token', 'x-workspace-id': '7' }) =>
    new Request(`https://service.test${path}`, { method, headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })

describe('the Crew Cubed service', () => {
    it('lists only the templates every workspace may install', async () => {
        const hub = fakeHub()
        const res = await handle(req('GET', '/v1/catalog'), ENV, hub.send)
        expect(await res.json()).toEqual({ core: [{ id: 't-all', name: 'Sales Crew', description: 'd', members: [{ name: 'Ann', role: 'Rep' }], art: null }] })
        expect(hub.calls.find(c => c.path.endsWith('/templates'))?.auth).toBe('Bearer rko_test')
        expect(hub.calls.find(c => c.path === '/api/v1/me')?.auth).toBe('Bearer user-token')
    })

    it('installs a Core Crew template into the Dept. named by id', async () => {
        const hub = fakeHub()
        const res = await handle(req('POST', '/api/v1/templates/install', { templateId: 't-all', deptId: 'b1' }), ENV, hub.send)
        expect(res.status).toBe(200)
        expect(await res.json()).toEqual({ templateId: 't-all', deptId: 'b1', memberIds: ['c1'], warnings: [] })
        expect(hub.calls.find(c => c.path.endsWith('/workspaces/7/templates'))?.body).toEqual({ templates: [{ id: 't-all', box: 'Sales' }] })
    })

    it('refuses a template outside the Core Crew', async () => {
        const res = await handle(req('POST', '/v1/templates/install', { templateId: 't-int', deptId: 'b1' }), ENV, fakeHub().send)
        expect(res.status).toBe(404)
        expect((await res.json()).error.code).toBe('notInCatalog')
    })

    it('lets only admins change anything', async () => {
        const res = await handle(req('POST', '/v1/depts', { name: 'Ops' }), ENV, fakeHub({ role: 'member' }).send)
        expect(res.status).toBe(403)
        expect((await res.json()).error.code).toBe('notAdmin')
    })

    it('refuses a workspace the caller is not signed in to', async () => {
        const res = await handle(req('GET', '/v1/depts'), ENV, fakeHub({ workspaceId: 8 }).send)
        expect((await res.json()).error.code).toBe('wrongWorkspace')
    })

    it("refuses a workspace that is not the organization's", async () => {
        const res = await handle(req('GET', '/v1/depts'), ENV, fakeHub({ ours: false }).send)
        expect((await res.json()).error.code).toBe('notOurWorkspace')
    })

    it('refuses a call without the hub session', async () => {
        const res = await handle(req('GET', '/v1/depts', undefined, {}), ENV, fakeHub().send)
        expect(res.status).toBe(401)
    })

    it('creates, renames and refuses a duplicate Dept.', async () => {
        const hub = fakeHub()
        const made = await handle(req('POST', '/v1/depts', { name: ' Ops ' }), ENV, hub.send)
        expect(made.status).toBe(201)
        expect(await made.json()).toEqual({ id: 'b2', name: 'Ops' })
        const twice = await handle(req('PATCH', '/v1/depts/b2', { name: 'sales' }), ENV, hub.send)
        expect((await twice.json()).error.code).toBe('duplicateDeptName')
    })

    it('deletes only an empty Dept.', async () => {
        const full = await handle(req('DELETE', '/v1/depts/b1'), ENV, fakeHub().send)
        expect((await full.json()).error.code).toBe('deptNotEmpty')
        const hub = fakeHub({ boxes: [{ id: 'b1', name: 'Empty', coworkerCount: 0 }] })
        const gone = await handle(req('DELETE', '/v1/depts/b1'), ENV, hub.send)
        expect(gone.status).toBe(204)
        expect(hub.calls.some(c => c.method === 'DELETE' && c.path.endsWith('/boxes/b1'))).toBe(true)
    })

    it('moves a Crew Member to a Dept. of the workspace, for admins', async () => {
        const hub = fakeHub()
        const moved = await handle(req('PATCH', '/v1/crew-members/c1/dept', { deptId: 'b1' }), ENV, hub.send)
        expect(moved.status).toBe(200)
        expect(await moved.json()).toEqual({ crewMemberId: 'c1', deptId: 'b1' })
        expect(hub.calls.find(c => c.method === 'PATCH')).toMatchObject({ path: '/api/organization/v1/workspaces/7/coworkers/c1', body: { spaceId: 'b1' } })
        expect((await handle(req('PATCH', '/v1/crew-members/c1/dept', { deptId: 'nope' }), ENV, hub.send)).status).toBe(404)
        expect(await (await handle(req('PATCH', '/v1/crew-members/gone/dept', { deptId: 'b1' }), ENV, hub.send)).json()).toMatchObject({ error: { code: 'crewMemberNotFound' } })
        expect((await handle(req('PATCH', '/v1/crew-members/c1/dept', { deptId: 'b1' }), ENV, fakeHub({ role: 'member' }).send)).status).toBe(403)
    })

    it('saves a Crew Member as a template only for the organization team', async () => {
        const hub = fakeHub()
        expect(await (await handle(req('GET', '/v1/abilities'), ENV, hub.send)).json()).toEqual({ orgTeam: true })
        const saved = await handle(req('POST', '/v1/crew-members/c1/template', { name: 'Closer' }), ENV, hub.send)
        expect(saved.status).toBe(201)
        expect(await saved.json()).toEqual({ templateId: 't-new', name: 'Closer' })
        expect(hub.calls.find(c => c.method === 'POST' && c.path.endsWith('/templates'))?.body).toEqual({ name: 'Closer', description: '', workspaceId: 7, coworkerIds: ['c1'] })

        const outsider = fakeHub({ team: ['someone-else'] })
        expect(await (await handle(req('GET', '/v1/abilities'), ENV, outsider.send)).json()).toEqual({ orgTeam: false })
        const refused = await handle(req('POST', '/v1/crew-members/c1/template', { name: 'Closer' }), ENV, outsider.send)
        expect(refused.status).toBe(403)
        expect(outsider.calls.some(c => c.method === 'POST' && c.path.endsWith('/templates'))).toBe(false)
    })

    it('can be paused without a deploy', async () => {
        const res = await handle(req('POST', '/v1/depts', { name: 'Ops' }), { ...ENV, SERVICE_PAUSED: 'writes' }, fakeHub().send)
        expect((await res.json()).error.code).toBe('servicePaused')
        const read = await handle(req('GET', '/v1/depts'), { ...ENV, SERVICE_PAUSED: 'writes' }, fakeHub().send)
        expect(read.status).toBe(200)
    })

    it('reads the path whichever address Vercel hands over', () => {
        expect(pathOf(new URL('https://s.test/v1/depts/b1'))).toBe('/v1/depts/b1')
        expect(pathOf(new URL('https://s.test/api/v1?path=depts/b1'))).toBe('/v1/depts/b1')
        expect(pathOf(new URL('https://s.test/api/v1/catalog/'))).toBe('/v1/catalog')
    })
})

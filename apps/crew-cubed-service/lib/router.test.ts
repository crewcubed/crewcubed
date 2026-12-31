import { describe, expect, it } from 'vitest'

import { handle, pathOf, personalFor } from './router.js'

const HUB = 'https://hub.test'
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_test', KV_REST_API_URL: 'https://kv.test', KV_REST_API_TOKEN: 'kv-token' }

type Box = { id: string; name: string; coworkerCount: number }

function fakeHub({ role = 'admin', workspaceId = 7, ours = true, status = 'active', team = ['u'], boxes = [{ id: 'b1', name: 'Sales', coworkerCount: 2 }] as Box[], userId = 'u', kv = new Map<string, string>(), kvDown = false }: { role?: string; workspaceId?: number; ours?: boolean; status?: string; team?: string[]; boxes?: Box[]; userId?: string; kv?: Map<string, string>; kvDown?: boolean } = {}) {
    const calls: { method: string; path: string; body?: unknown; auth?: string | null }[] = []
    const state = { boxes: [...boxes] }
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const method = init?.method ?? 'GET'
        const body = init?.body ? JSON.parse(String(init.body)) : undefined
        calls.push({ method, path: url.pathname, body, auth: new Headers(init?.headers).get('authorization') })
        const json = (data: unknown, status = 200) => Response.json(data, { status })
        // Upstash's REST API: one command as a JSON array, answered as { result }.
        if (url.origin === 'https://kv.test') {
            if (kvDown || new Headers(init?.headers).get('authorization') !== 'Bearer kv-token') return json({ error: 'down' }, 500)
            const [command, ...args] = body as (string | number)[]
            if (command === 'GET') return json({ result: kv.get(String(args[0])) ?? null })
            if (command === 'HGET') return json({ result: (JSON.parse(kv.get(String(args[0])) ?? '{}') as Record<string, string>)[String(args[1])] ?? null })
            const [, , key, expected, next] = args
            const stored = kv.get(String(key))
            let version = 0
            try {
                const value = stored ? JSON.parse(stored) : null
                if (typeof value?.version === 'number') version = value.version
            } catch {}
            if (version !== Number(expected)) return json({ result: 0 })
            kv.set(String(key), String(next))
            return json({ result: 1 })
        }
        if (url.pathname === '/api/v1/me') return json({ user: { id: userId, email: null, name: null, avatarUrl: null }, workspace: { id: workspaceId, name: 'W', iconUrl: null, plan: 'x', subscribed: true, role } })
        const base = '/api/organization/v1'
        if (url.pathname === `${base}/workspaces/7`) return ours ? json({ id: 7, status, credit: { usedMicros: 0, leftMicros: 1, given: true } }) : json({ error: 'Not found' }, 404)
        if (url.pathname === `${base}/templates` && method === 'GET')
            return json({ data: [{ id: 't-all', name: 'Sales Crew', description: 'd', coworkers: [{ name: 'Ann', role: 'Rep' }], sourceWorkspaceId: null, reach: { kind: 'all' }, installCount: 0, capturedAt: 'x' }, { id: 't-home', name: 'Home Crew', description: 'h', coworkers: [{ name: 'Holly', role: 'Calendar' }], sourceWorkspaceId: null, reach: { kind: 'all' }, installCount: 0, capturedAt: 'x' }, { id: 't-int', name: 'Internal', description: 'd', coworkers: [], sourceWorkspaceId: null, reach: { kind: 'internal' }, installCount: 0, capturedAt: 'x' }] })
        if (url.pathname === `${base}/workspaces/7/boxes` && method === 'GET') return json({ boxes: state.boxes.map(b => ({ ...b, createdAt: null })) })
        if (url.pathname === `${base}/workspaces/7/boxes` && method === 'POST') {
            state.boxes.push({ id: `b${state.boxes.length + 1}`, name: body.names[0], coworkerCount: 0 })
            return json({}, 201)
        }
        if (url.pathname.startsWith(`${base}/workspaces/7/boxes/`) && method === 'PATCH') return json({})
        if (url.pathname.startsWith(`${base}/workspaces/7/boxes/`) && method === 'DELETE') return json({})
        if (url.pathname === `${base}/organization/coworker-images`) return json({ images: [{ id: 'lib-1', name: 'Milo', url: 'https://x/lib-1.webp' }, { id: 'base-contrast-blue', name: 'Blue', url: '/coworker-images/contrast/blue.webp' }], chiefOfStaffImageUrl: null })
        if (url.pathname === `${base}/team`) return json({ members: team.map(userId => ({ userId, email: null, name: null, role: 'owner' })), invitations: [] })
        if (url.pathname === `${base}/workspaces/7/coworkers` && method === 'GET') return json({ agents: [] })
        if (url.pathname === `${base}/workspaces/7/coworkers/gone` && method === 'PATCH') return json({ error: 'Not found' }, 404)
        if (url.pathname === `${base}/workspaces/7/coworkers/full` && method === 'PATCH') return json({ error: { code: 'refused', message: 'No free coworker slot on your plan. Start Pro for unlimited coworkers, or delete a coworker to make room.', reason: 'noFreeCoworkerSlot' } }, 422)
        if (url.pathname === `${base}/workspaces/7/coworkers/odd` && method === 'PATCH') return json({ error: { code: 'refused', message: 'Something Rerun says.', reason: 'somethingNew' } }, 422)
        if (url.pathname.startsWith(`${base}/workspaces/7/coworkers/`) && method === 'PATCH') return json({ ok: true })
        if (url.pathname === `${base}/templates` && method === 'POST') return json({ id: 't-new', name: body.name, description: body.description, coworkers: [], sourceWorkspaceId: 7, reach: { kind: 'internal' }, installCount: 0, capturedAt: 'x' }, 201)
        if (url.pathname === `${base}/workspaces/7/templates` && state.boxes.length === 0) state.boxes.push({ id: 'b-new', name: 'Crew', coworkerCount: 0 })
        if (url.pathname === `${base}/workspaces/7/templates`) return json({ installed: [{ templateId: body.templates[0].id, coworkerIds: ['c1'], alreadyInstalled: false }] })
        return json({ error: 'unexpected' }, 500)
    }) as typeof fetch
    return { send, calls }
}

const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = { authorization: 'Bearer user-token', 'x-workspace-id': '7' }) =>
    new Request(`https://service.test${path}`, { method, headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })

describe('the Crew Cubed service', () => {
    it.each([
        ['an admin opening an app', 'admin', { 'x-time-zone': 'America/New_York' }, {}, true],
        ['a member', 'member', { 'x-time-zone': 'America/New_York' }, {}, false],
        ['an app that sends no time zone', 'admin', {}, {}, false],
        ['paused changes', 'admin', { 'x-time-zone': 'America/New_York' }, { SERVICE_PAUSED: 'writes' }, false],
    ])("looks at the crew's time zone for %s: %s", async (_, role, headers, env, looks) => {
        const hub = fakeHub({ role })
        const work: Promise<unknown>[] = []
        await handle(req('GET', '/v1/pins', undefined, { authorization: 'Bearer user-token', 'x-workspace-id': '7', ...headers }), { ...ENV, ...env }, hub.send, job => work.push(job))
        await Promise.all(work)
        expect(hub.calls.some(call => Array.isArray(call.body) && String(call.body[1]).startsWith('crewzone:'))).toBe(looks)
    })

    it('lists only the templates every workspace may install', async () => {
        const hub = fakeHub()
        const res = await handle(req('GET', '/v1/catalog'), ENV, hub.send)
        expect(await res.json()).toEqual({ kind: 'work', core: [{ id: 't-all', name: 'Sales Crew', description: 'd', members: [{ name: 'Ann', role: 'Rep' }], art: null }], library: [] })
        expect(hub.calls.find(c => c.path.endsWith('/templates'))?.auth).toBe('Bearer rko_test')
        expect(hub.calls.find(c => c.path === '/api/v1/me')?.auth).toBe('Bearer user-token')
    })

    // docs/crew-cubed/crew-home-plan.md: Work and Personal are two workspaces, each with its own templates.
    it('shows a Personal workspace the Home Crews, and a Work one none of them', async () => {
        const personal = new Map([['workspace-kinds:v1', JSON.stringify({ 7: 'personal' })]])
        const home = await (await handle(req('GET', '/v1/catalog'), ENV, fakeHub({ kv: personal }).send)).json()
        expect(home).toEqual({ kind: 'personal', core: [{ id: 't-home', name: 'Home Crew', description: 'h', members: [{ name: 'Holly', role: 'Calendar', skills: expect.arrayContaining([{ name: 'Plan the week', description: 'Lays out your week, finds the clashes and says what to move.' }]) }], art: null }], library: [] })
        const work = await (await handle(req('GET', '/v1/catalog'), ENV, fakeHub().send)).json()
        expect(work.core.map((template: { id: string }) => template.id)).toEqual(['t-all'])
    })

    it('installs only the templates of its own kind of workspace', async () => {
        const personal = new Map([['workspace-kinds:v1', JSON.stringify({ 7: 'personal' })]])
        const wrong = await handle(req('POST', '/v1/templates/install', { templateId: 't-all', deptId: 'b1' }), ENV, fakeHub({ kv: personal }).send)
        expect([wrong.status, (await wrong.json()).error.code]).toEqual([404, 'notInCatalog'])
        expect((await handle(req('POST', '/v1/templates/install', { templateId: 't-home', deptId: 'b1' }), ENV, fakeHub({ kv: personal }).send)).status).toBe(200)
        const other = await handle(req('POST', '/v1/templates/install', { templateId: 't-home', deptId: 'b1' }), ENV, fakeHub().send)
        expect([other.status, (await other.json()).error.code]).toEqual([404, 'notInCatalog'])
    })

    it('shows the Work library when the store cannot say which kind it is, and installs nothing', async () => {
        const down = fakeHub({ kvDown: true })
        expect((await (await handle(req('GET', '/v1/catalog'), ENV, down.send)).json()).kind).toBe('work')
        expect((await handle(req('POST', '/v1/templates/install', { templateId: 't-all', deptId: 'b1' }), ENV, down.send)).status).toBe(503)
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

    it.each(['archived', 'suspended', 'closing'])('refuses a workspace that is %s, on reads and on pins', async status => {
        for (const [method, path] of [['GET', '/v1/depts'], ['GET', '/v1/pins']] as const) {
            const res = await handle(req(method, path), ENV, fakeHub({ status }).send)
            expect(await res.json()).toEqual({ error: { code: 'notOurWorkspace', message: 'This workspace is not active.' } })
        }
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

    it('renames the workspace of an admin, and sends the hub nothing but the name', async () => {
        const hub = fakeHub()
        const done = await handle(req('PATCH', '/v1/workspace', { name: ' The Lees ', externalId: 'someone-else', workspaceId: 9 }), ENV, hub.send)
        expect(await done.json()).toEqual({ id: 7, name: 'The Lees' })
        const sent = hub.calls.filter(c => c.method === 'PATCH')
        expect(sent).toHaveLength(1)
        expect(sent[0]!.path).toMatch(/\/workspaces\/7$/)
        expect(sent[0]!.body).toEqual({ name: 'The Lees' })
        for (const name of ['  ', 'x'.repeat(61)]) expect((await handle(req('PATCH', '/v1/workspace', { name }), ENV, hub.send)).status).toBe(400)
        const member = fakeHub({ role: 'member' })
        expect((await (await handle(req('PATCH', '/v1/workspace', { name: 'Mine' }), ENV, member.send)).json()).error.code).toBe('notAdmin')
        expect(member.calls.some(c => c.method === 'PATCH')).toBe(false)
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
        expect(pathOf(new URL('https://s.test/s/AbC123'))).toBe('/v1/share-page/AbC123')
        expect(pathOf(new URL('https://s.test/s/AbC123/x'))).toBe('/s/AbC123/x')
    })

    it('keeps each person their own pins, per workspace', async () => {
        const kv = new Map<string, string>()
        const empty = await handle(req('GET', '/v1/pins'), ENV, fakeHub({ kv }).send)
        expect(await empty.json()).toEqual({ pins: [], version: 0 })
        const saved = await handle(req('PUT', '/v1/pins', { pins: ['c2', 'foreman', 'c1', 'c2'], version: 0 }), ENV, fakeHub({ kv, role: 'member' }).send)
        expect(await saved.json()).toEqual({ pins: ['c2', 'c1'], version: 1 })
        expect(await (await handle(req('GET', '/v1/pins'), ENV, fakeHub({ kv }).send)).json()).toEqual({ pins: ['c2', 'c1'], version: 1 })
        expect(await (await handle(req('GET', '/v1/pins'), ENV, fakeHub({ kv, userId: 'someone-else' }).send)).json()).toEqual({ pins: [], version: 0 })
        expect([...kv.keys()]).toEqual(['pins:v1:7:u'])
    })

    it('refuses a save that started from an old version', async () => {
        const kv = new Map([['pins:v1:7:u', JSON.stringify({ pins: ['c1'], version: 3 })]])
        const res = await handle(req('PUT', '/v1/pins', { pins: ['c9'], version: 2 }), ENV, fakeHub({ kv }).send)
        expect(res.status).toBe(409)
        expect((await res.json()).error.code).toBe('pinsChanged')
        expect(JSON.parse(kv.get('pins:v1:7:u') ?? '')).toEqual({ pins: ['c1'], version: 3 })
    })

    it('refuses bad pins, and says so when the store is down or not set up', async () => {
        expect((await handle(req('PUT', '/v1/pins', { pins: [''], version: 0 }), ENV, fakeHub().send)).status).toBe(400)
        const down = await handle(req('GET', '/v1/pins'), ENV, fakeHub({ kvDown: true }).send)
        expect(down.status).toBe(503)
        expect((await down.json()).error.code).toBe('storeUnavailable')
        const unset = await handle(req('GET', '/v1/pins'), { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_test' }, fakeHub().send)
        expect((await unset.json()).error.code).toBe('servicePaused')
    })

    it('pauses pin saves with the other writes, and needs the hub session for pins', async () => {
        const paused = await handle(req('PUT', '/v1/pins', { pins: ['c1'], version: 0 }), { ...ENV, SERVICE_PAUSED: 'writes' }, fakeHub().send)
        expect((await paused.json()).error.code).toBe('servicePaused')
        expect((await handle(req('GET', '/v1/pins', undefined, {}), ENV, fakeHub().send)).status).toBe(401)
        const foreign = await handle(req('GET', '/v1/pins'), ENV, fakeHub({ ours: false }).send)
        expect((await foreign.json()).error.code).toBe('notOurWorkspace')
    })

    it('gets past a stored list it cannot read', async () => {
        const kv = new Map([['pins:v1:7:u', 'not json']])
        const read = await (await handle(req('GET', '/v1/pins'), ENV, fakeHub({ kv }).send)).json()
        expect(read).toEqual({ pins: [], version: 0 })
        expect((await handle(req('PUT', '/v1/pins', { pins: ['c1'], version: read.version }), ENV, fakeHub({ kv }).send)).status).toBe(200)
        kv.set('pins:v1:7:u', JSON.stringify({ pins: Array.from({ length: 60 }, (_, i) => `c${i}`), version: 4 }))
        const tooMany = await (await handle(req('GET', '/v1/pins'), ENV, fakeHub({ kv }).send)).json()
        expect(tooMany.pins).toHaveLength(50)
        expect(tooMany.version).toBe(4)
        expect((await handle(req('PUT', '/v1/pins', { pins: ['c1'], version: 4 }), ENV, fakeHub({ kv }).send)).status).toBe(200)
    })

    it('names the library pictures by their id, for any member', async () => {
        const res = await handle(req('GET', '/v1/picture-names'), ENV, fakeHub({ role: 'member' }).send)
        expect(await res.json()).toEqual({ names: { 'lib-1': 'Milo', 'base-contrast-blue': 'Blue' } })
    })

    it('installs a template with no Dept. into the first one', async () => {
        const hub = fakeHub()
        const res = await handle(req('POST', '/v1/templates/install', { templateId: 't-all' }), ENV, hub.send)
        expect(await res.json()).toMatchObject({ templateId: 't-all', deptId: 'b1' })
        expect(hub.calls.find(call => call.path.endsWith('/workspaces/7/templates'))?.body).toEqual({ templates: [{ id: 't-all', box: 'Sales' }] })
    })

    it('installs into the Dept. the hub makes when the workspace has none', async () => {
        const hub = fakeHub({ boxes: [] })
        const res = await handle(req('POST', '/v1/templates/install', { templateId: 't-all' }), ENV, hub.send)
        expect(await res.json()).toMatchObject({ deptId: 'b-new' })
        expect(hub.calls.find(call => call.path.endsWith('/workspaces/7/templates'))?.body).toEqual({ templates: [{ id: 't-all' }] })
    })

    it('lets an admin switch a Crew Member on and off', async () => {
        const hub = fakeHub()
        const on = await handle(req('PATCH', '/v1/crew-members/c9/active', { on: true }), ENV, hub.send)
        expect(await on.json()).toEqual({ crewMemberId: 'c9', on: true })
        const off = await handle(req('PATCH', '/api/v1?path=crew-members/c9/active', { on: false }), ENV, hub.send)
        expect(await off.json()).toEqual({ crewMemberId: 'c9', on: false })
        expect(hub.calls.filter(c => c.method === 'PATCH').map(c => c.body)).toEqual([{ active: true }, { active: false }])
    })

    it('refuses a switch from a member who is not an admin', async () => {
        const hub = fakeHub({ role: 'member' })
        const res = await handle(req('PATCH', '/v1/crew-members/c9/active', { on: true }), ENV, hub.send)
        expect((await res.json()).error.code).toBe('notAdmin')
        expect(hub.calls.some(c => c.method === 'PATCH')).toBe(false)
    })

    it("says in Crew Cubed words why a Crew Member can't be switched on", async () => {
        const full = await handle(req('PATCH', '/v1/crew-members/full/active', { on: true }), ENV, fakeHub().send)
        expect(full.status).toBe(409)
        expect(await full.json()).toEqual({ error: { code: 'cannotSwitchOn', message: 'No free Crew Member slot on your plan. Switch another Crew Member off first.' } })
        const odd = await handle(req('PATCH', '/v1/crew-members/odd/active', { on: true }), ENV, fakeHub().send)
        expect((await odd.json()).error).toEqual({ code: 'cannotSwitchOn', message: 'This Crew Member cannot be switched on right now.' })
        const gone = await handle(req('PATCH', '/v1/crew-members/gone/active', { on: false }), ENV, fakeHub().send)
        expect((await gone.json()).error.code).toBe('crewMemberNotFound')
        const bad = await handle(req('PATCH', '/v1/crew-members/c9/active', { on: 'yes' }), ENV, fakeHub().send)
        expect((await bad.json()).error.code).toBe('badInput')
    })
})

describe('who gets a Personal workspace', () => {
    it.each([
        ['on', 'a@b.test', true],
        ['on', null, true],
        [undefined, 'a@b.test', false],
        ['off', 'off', false],
        ['', '', false],
        ['A@b.test , c@d.test', ' a@B.test', true],
        ['a@b.test', 'aa@b.test', false],
        ['a@b.test,', null, false],
    ])('%s for %s: %s', (setting, email, open) => {
        expect(personalFor(setting)(email)).toBe(open)
    })
})

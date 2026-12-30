import type { ShareCard } from '@rerun/contracts'
import { beforeEach, describe, expect, it } from 'vitest'

import { forgetHubActionIds } from './hub-actions.js'
import { handle } from './router.js'

const HUB = 'https://hub.test'
const KV = 'https://kv.test'
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_test', KV_REST_API_URL: KV, KV_REST_API_TOKEN: 't', SHARE_ORIGIN: 'https://crewcubed.test' }
const CREATE_ID = 'e'.repeat(42)
const READ_ID = 'f'.repeat(42)
const INSTALL_ID = 'a'.repeat(42)
const LIST_ID = 'b'.repeat(42)
const REVOKE_ID = 'c'.repeat(42)
const SCOTT = '7f3c2a10-1b2c-4d5e-8f90-a1b2c3d4e5f6'
const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345'

const PREVIEW = {
    agent: { key: 'scott', name: 'Scott', role: '', description: 'Answers the phone.', connectorSlugs: ['gmail'], setupRequired: null, skills: [{ name: 'Triage', description: '' }], schedules: [{ name: 'Morning', cron: '0 8 * * *' }], triggers: [], tools: [] },
    connectors: [{ slug: 'gmail', name: 'Gmail', icon: '/icons/gmail.svg' }],
    envKeyCount: 1,
    mcpAuthCount: 4,
    include: { memories: false, database: false, files: false },
    contents: { memories: { count: 0, bytes: 0 }, database: { count: 0, bytes: 0 }, files: { count: 0, bytes: 0 } },
    capturedAt: '2026-12-19T00:00:00Z',
    sharedBy: 'Crew',
}

function fakeWorld({ preview = PREVIEW as unknown, look = { image: { id: 'robot', url: '/coworker-images/robot.webp' } } as unknown, installed = { ok: true, agentId: 'copy1', agentName: 'Scott', inactive: false, warnings: [], agents: [] } as unknown, coworkers = undefined as unknown } = {}) {
    const store = new Map<string, string>()
    const actions: { id: string | null; body: unknown; auth: string | null }[] = []
    const patches: { path: string; body: unknown }[] = []
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const method = init?.method ?? 'GET'
        const json = (data: unknown, status = 200) => Response.json(data, { status })
        if (url.origin === KV) {
            const [name, key, value] = JSON.parse(String(init?.body)) as [string, string, string]
            if (name === 'SET') store.set(key, value)
            if (name === 'INCR') store.set(key, String(Number(store.get(key) ?? 0) + 1))
            if (name === 'DEL') store.delete(key)
            return json({ result: name === 'GET' ? (store.get(key) ?? null) : name === 'INCR' ? Number(store.get(key)) : 'OK' })
        }
        if (url.pathname === '/' && method === 'GET') return new Response('<script src="/_next/static/chunks/x.js"></script>')
        if (url.pathname === '/_next/static/chunks/x.js')
            return new Response(`(0,p.createServerReference)("${CREATE_ID}",p.callServer,void 0,p.findSourceMapURL,"createAgentShareAction"),(0,p.createServerReference)("${READ_ID}",p.callServer,void 0,p.findSourceMapURL,"getSharedAgentAction"),(0,p.createServerReference)("${INSTALL_ID}",p.callServer,void 0,p.findSourceMapURL,"installSharedAgentAction"),(0,p.createServerReference)("${LIST_ID}",p.callServer,void 0,p.findSourceMapURL,"listAgentSharesAction"),(0,p.createServerReference)("${REVOKE_ID}",p.callServer,void 0,p.findSourceMapURL,"revokeAgentShareAction")`)
        if (url.pathname === '/' && method === 'POST') {
            const headers = new Headers(init?.headers)
            const id = headers.get('next-action')
            actions.push({ id, body: JSON.parse(String(init?.body)), auth: headers.get('authorization') })
            const answers: Record<string, unknown> = {
                [CREATE_ID]: { ok: true, url: `https://app.crewcubed.com/?share=${TOKEN}`, warnings: [], reused: false },
                [READ_ID]: preview,
                [INSTALL_ID]: installed,
                [LIST_ID]: { ok: true, shares: [{ id: 'other', url: 'https://app.crewcubed.com/?share=zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz' }, { id: 'share1', url: `https://app.crewcubed.com/?share=${TOKEN}`, ...(coworkers ? { coworkers } : { sourceAgentId: SCOTT }) }] },
                [REVOKE_ID]: { ok: true },
            }
            const answer = answers[id ?? '']
            return new Response(`0:{"a":"$@1","f":"","b":"build"}\n1:${JSON.stringify(answer)}\n`, { headers: { 'content-type': 'text/x-component' } })
        }
        if (url.pathname === '/api/v1/me') return json({ user: { id: 'u', email: null, name: null, avatarUrl: null }, workspace: { id: 7, name: 'W', iconUrl: null, plan: 'x', subscribed: true, role: 'member' } })
        if (url.pathname === '/api/organization/v1/workspaces/7') return json({ id: 7, status: 'active', credit: { usedMicros: 0, leftMicros: 1, given: true } })
        if (url.pathname === '/api/organization/v1/workspaces/7/coworkers') return json({ agents: [{ id: SCOTT, name: 'Scott', look }] })
        if (url.pathname.startsWith('/api/organization/v1/workspaces/7/coworkers/') && method === 'PATCH') {
            patches.push({ path: url.pathname, body: JSON.parse(String(init?.body)) })
            return json({ id: 'copy1' })
        }
        return json({ error: 'unexpected' }, 500)
    }) as typeof fetch
    return { send, store, actions, patches }
}

const signedIn = { authorization: 'Bearer user-token', 'x-workspace-id': '7' }
const share = (world: ReturnType<typeof fakeWorld>) => handle(new Request(`https://service.test/v1/crew-members/${SCOTT}/share`, { method: 'POST', headers: signedIn }), ENV, world.send)
const read = (world: ReturnType<typeof fakeWorld>, code: string, address = '1.2.3.4') => handle(new Request(`https://service.test/v1/shares/${code}`, { headers: { 'x-forwarded-for': address } }), ENV, world.send)
const codeOf = async (res: Response) => ((await res.json()) as { code: string }).code

describe('sharing a Crew Member on our own address', () => {
    beforeEach(() => forgetHubActionIds())

    it("hands out our link, keeping Rerun's token and the picture under a code of its own", async () => {
        const world = fakeWorld()
        const res = await share(world)
        const body = (await res.json()) as { url: string; code: string }
        expect(res.status).toBe(200)
        expect(body.code).toMatch(/^[A-Za-z0-9]{32}$/)
        expect(body.url).toBe(`https://crewcubed.test/s/${body.code}`)
        expect(JSON.parse(world.store.get(`shares:v1:${body.code}`) as string)).toEqual({ token: TOKEN, picture: { id: 'robot', url: '/coworker-images/robot.webp' }, workspaceId: 7, crewMemberId: SCOTT, madeBy: 'u' })
        expect(world.actions[0]).toMatchObject({ id: CREATE_ID, auth: 'Bearer user-token', body: [{ agentId: SCOTT, agentIds: [SCOTT], include: { memories: false, database: false, files: false } }] })
    })

    it('keeps no picture for a Crew Member that wears none', async () => {
        const world = fakeWorld({ look: null })
        const code = await codeOf(await share(world))
        expect(JSON.parse(world.store.get(`shares:v1:${code}`) as string).picture).toBeNull()
    })
})

describe("a share link's card", () => {
    beforeEach(() => forgetHubActionIds())

    it('answers anyone holding the link, read live from Rerun without a session, and nothing secret', async () => {
        const world = fakeWorld()
        const code = await codeOf(await share(world))
        const res = await read(world, code)
        expect(res.status).toBe(200)
        expect(await res.json()).toEqual({
            name: 'Scott',
            description: 'Answers the phone.',
            picture: `${HUB}/coworker-images/robot.webp`,
            skills: ['Triage'],
            schedules: 1,
            apps: [{ name: 'Gmail', icon: `${HUB}/icons/gmail.svg` }],
            keys: 1,
            signIns: 4,
            carries: { memories: false, database: false, files: false },
        })
        const reading = world.actions.find(action => action.id === READ_ID)
        expect(reading).toEqual({ id: READ_ID, body: [TOKEN], auth: null })
    })

    it('says the link no longer works for an unknown code, a malformed one, or one revoked in Rerun', async () => {
        const world = fakeWorld({ preview: null })
        const code = await codeOf(await share(world))
        for (const tried of [code, 'A'.repeat(32), 'short', '../x']) {
            const res = await read(world, encodeURIComponent(tried))
            expect(res.status).toBe(404)
            expect(((await res.json()) as { error: { code: string } }).error.code).toBe('shareGone')
        }
    })

    it('stops an address that tries too many codes in a minute', async () => {
        const world = fakeWorld()
        for (let i = 0; i < 60; i++) await read(world, 'A'.repeat(32), '9.9.9.9')
        const res = await read(world, 'A'.repeat(32), '9.9.9.9')
        expect(res.status).toBe(429)
        expect((await read(world, 'A'.repeat(32), '8.8.8.8')).status).toBe(404)
    })
})

const add = (world: ReturnType<typeof fakeWorld>, code: string, deptId = 'dept1') => handle(new Request(`https://service.test/v1/shares/${code}/add`, { method: 'POST', headers: { ...signedIn, 'content-type': 'application/json' }, body: JSON.stringify({ deptId }) }), ENV, world.send)
const revoke = (world: ReturnType<typeof fakeWorld>, code: string, headers: Record<string, string> = signedIn) => handle(new Request(`https://service.test/v1/shares/${code}`, { method: 'DELETE', headers }), ENV, world.send)

describe('adding a shared copy', () => {
    beforeEach(() => forgetHubActionIds())

    it("adds it to the Dept. with the person's session, then puts the picture back", async () => {
        const world = fakeWorld()
        const code = await codeOf(await share(world))
        const res = await add(world, code)
        expect(res.status).toBe(200)
        expect(await res.json()).toEqual({ crewMemberId: 'copy1', name: 'Scott', switchedOn: true })
        expect(world.actions.find(action => action.id === INSTALL_ID)).toEqual({ id: INSTALL_ID, auth: 'Bearer user-token', body: [{ token: TOKEN, spaceId: 'dept1' }] })
        expect(world.patches).toEqual([{ path: '/api/organization/v1/workspaces/7/coworkers/copy1', body: { imageId: 'robot' } }])
    })

    it('leaves the default picture when the shared Crew Member wore none', async () => {
        const world = fakeWorld({ look: null })
        await add(world, await codeOf(await share(world)))
        expect(world.patches).toEqual([])
    })

    it("says Rerun's refusals in our words", async () => {
        const cases: [unknown, string, string][] = [
            [{ ok: false, error: 'This link no longer works', code: 'shareLinkGone' }, 'shareGone', 'This link no longer works. Ask whoever sent it for a new one.'],
            [{ ok: false, error: 'No active plan', code: 'noActivePlan' }, 'planInactive', 'Your workspace’s plan isn’t active, so it can’t add Crew Members right now.'],
            [{ ok: false, error: 'Box not found', code: 'boxNotFound' }, 'deptNotFound', 'This Dept. no longer exists.'],
            [{ ok: false, error: 'Access denied' }, 'noBoxAccess', 'You can’t add Crew Members to this Dept.'],
            [{ ok: false, error: 'Could not add the coworker', code: 'addSharedCoworkerFailed' }, 'hubUnavailable', 'Crew Cubed could not add this Crew Member. Try again in a moment.'],
        ]
        for (const [installed, errorCode, message] of cases) {
            forgetHubActionIds()
            const world = fakeWorld({ installed })
            const res = await add(world, await codeOf(await share(world)))
            expect(await res.json()).toEqual({ error: { code: errorCode, message } })
        }
    })

    it('refuses a code that is gone before calling Rerun', async () => {
        const world = fakeWorld()
        expect((await add(world, 'A'.repeat(32))).status).toBe(404)
        expect(world.actions.some(action => action.id === INSTALL_ID)).toBe(false)
    })
})

describe('ending a share link', () => {
    beforeEach(() => forgetHubActionIds())

    it("revokes Rerun's link and forgets the code", async () => {
        const world = fakeWorld()
        const code = await codeOf(await share(world))
        expect((await revoke(world, code)).status).toBe(204)
        expect(world.actions.find(action => action.id === REVOKE_ID)?.body).toEqual(['share1'])
        expect(world.store.has(`shares:v1:${code}`)).toBe(false)
    })

    it('lets only whoever made it end it', async () => {
        const world = fakeWorld()
        const code = await codeOf(await share(world))
        world.store.set(`shares:v1:${code}`, JSON.stringify({ ...JSON.parse(world.store.get(`shares:v1:${code}`) as string), madeBy: 'someone else' }))
        expect((await revoke(world, code)).status).toBe(403)
        expect(world.actions.some(action => action.id === REVOKE_ID)).toBe(false)
    })
})

describe('the page on our address', () => {
    beforeEach(() => forgetHubActionIds())

    it('answers /s/<code>, as crewcubed.com forwards it, with the card read live', async () => {
        const world = fakeWorld()
        const code = await codeOf(await share(world))
        const res = await handle(new Request(`https://service.test/api/v1?path=share-page/${code}`, { headers: { 'user-agent': 'iPhone', 'x-forwarded-for': '5.5.5.5' } }), ENV, world.send)
        expect(res.status).toBe(200)
        expect(res.headers.get('content-type')).toContain('text/html')
        expect(await res.text()).toContain('<h1>Scott</h1>')
    })
})

const wrap = (world: ReturnType<typeof fakeWorld>, token: string) => handle(new Request('https://service.test/v1/shares', { method: 'POST', headers: { ...signedIn, 'content-type': 'application/json' }, body: JSON.stringify({ token }) }), ENV, world.send)

describe("the desktop's Share, on our address", () => {
    beforeEach(() => forgetHubActionIds())

    it("puts the link Rerun's dialog made on our address, with the Crew Member's picture", async () => {
        const world = fakeWorld()
        const res = await wrap(world, TOKEN)
        expect(res.status).toBe(200)
        const { code, url } = (await res.json()) as { code: string; url: string }
        expect(url).toBe(`https://crewcubed.test/s/${code}`)
        expect(JSON.parse(world.store.get(`shares:v1:${code}`) as string)).toEqual({ token: TOKEN, picture: { id: 'robot', url: '/coworker-images/robot.webp' }, workspaceId: 7, crewMemberId: SCOTT, madeBy: 'u' })
        expect(world.actions.find(action => action.id === LIST_ID)?.auth).toBe('Bearer user-token')
    })

    it('gives the same Rerun link the same address, from the phone or the desktop', async () => {
        const world = fakeWorld()
        const fromPhone = await codeOf(await share(world))
        expect(await codeOf(await share(world))).toBe(fromPhone)
        expect(await codeOf(await wrap(world, TOKEN))).toBe(fromPhone)
    })

    it("refuses a link that is not one of the workspace's own", async () => {
        const world = fakeWorld()
        const res = await wrap(world, 'q'.repeat(32))
        expect(res.status).toBe(404)
        expect([...world.store.keys()].some(key => key.startsWith('shares:v1:') && !key.includes(':rate') && !key.includes(':reads:'))).toBe(false)
    })
})

describe("Rerun's links since 2026-12-29, of one or several Crew Members", () => {
    beforeEach(() => forgetHubActionIds())

    const MIA = { ...PREVIEW, agent: { ...PREVIEW.agent, key: 'mia', name: 'Mia', description: 'Keeps the books.' }, include: { memories: true, database: false, files: false } }
    const cardOf = async (coworkers: unknown[]) => {
        const world = fakeWorld({ preview: { coworkers, sharedBy: 'Crew' } })
        return (await (await read(world, await codeOf(await share(world)))).json()) as ShareCard
    }

    it('reads the card of one as before', async () => {
        const before = fakeWorld()
        const card = await (await read(before, await codeOf(await share(before)))).json()
        forgetHubActionIds()
        expect(await cardOf([PREVIEW])).toEqual(card)
    })

    it('names everyone a link carries, and adds up what they bring', async () => {
        expect(await cardOf([PREVIEW, MIA])).toMatchObject({ name: 'Scott and Mia', description: '', skills: ['Triage'], schedules: 2, apps: [{ name: 'Gmail' }], keys: 2, signIns: 8, carries: { memories: true, database: false, files: false } })
    })

    it('adds the copy of one with its picture', async () => {
        const world = fakeWorld({ installed: { ok: true, agentIds: ['copy1'], names: ['Scott'], inactive: 0, failed: [], warnings: [], agents: [] } })
        const res = await add(world, await codeOf(await share(world)))
        expect(await res.json()).toEqual({ crewMemberId: 'copy1', name: 'Scott', switchedOn: true })
        expect(world.patches).toEqual([{ path: '/api/organization/v1/workspaces/7/coworkers/copy1', body: { imageId: 'robot' } }])
    })

    it('puts a link of several on our address without a picture, and says which were added', async () => {
        const world = fakeWorld({ coworkers: [{ agentId: SCOTT, name: 'Scott' }, { agentId: 'mia', name: 'Mia' }], installed: { ok: true, agentIds: ['copy1', 'copy2'], names: ['Scott', 'Mia'], inactive: 1, failed: [], warnings: [], agents: [] } })
        const code = await codeOf(await wrap(world, TOKEN))
        expect(JSON.parse(world.store.get(`shares:v1:${code}`) as string)).toMatchObject({ crewMemberId: SCOTT, picture: null })
        expect(await (await add(world, code)).json()).toEqual({ crewMemberId: 'copy1', name: 'Scott and Mia', switchedOn: false })
        expect(world.patches).toEqual([])
    })
})

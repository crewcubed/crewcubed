import { beforeEach, describe, expect, it } from 'vitest'

import { forgetHubActionIds } from './hub-actions.js'
import { handle } from './router.js'

const HUB = 'https://hub.test'
const KV = 'https://kv.test'
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_test', KV_REST_API_URL: KV, KV_REST_API_TOKEN: 't', SHARE_ORIGIN: 'https://crewcubed.test' }
const CREATE_ID = 'e'.repeat(42)
const READ_ID = 'f'.repeat(42)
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

function fakeWorld({ preview = PREVIEW as unknown, look = { image: { id: 'robot', url: '/coworker-images/robot.webp' } } as unknown } = {}) {
    const store = new Map<string, string>()
    const actions: { id: string | null; body: unknown; auth: string | null }[] = []
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const method = init?.method ?? 'GET'
        const json = (data: unknown, status = 200) => Response.json(data, { status })
        if (url.origin === KV) {
            const [name, key, value] = JSON.parse(String(init?.body)) as [string, string, string]
            if (name === 'SET') store.set(key, value)
            if (name === 'INCR') store.set(key, String(Number(store.get(key) ?? 0) + 1))
            return json({ result: name === 'GET' ? (store.get(key) ?? null) : name === 'INCR' ? Number(store.get(key)) : 'OK' })
        }
        if (url.pathname === '/' && method === 'GET') return new Response('<script src="/_next/static/chunks/x.js"></script>')
        if (url.pathname === '/_next/static/chunks/x.js')
            return new Response(`(0,p.createServerReference)("${CREATE_ID}",p.callServer,void 0,p.findSourceMapURL,"createAgentShareAction"),(0,p.createServerReference)("${READ_ID}",p.callServer,void 0,p.findSourceMapURL,"getSharedAgentAction")`)
        if (url.pathname === '/' && method === 'POST') {
            const headers = new Headers(init?.headers)
            const id = headers.get('next-action')
            actions.push({ id, body: JSON.parse(String(init?.body)), auth: headers.get('authorization') })
            const answer = id === CREATE_ID ? { ok: true, url: `https://app.crewcubed.com/?share=${TOKEN}`, warnings: [], reused: false } : preview
            return new Response(`0:{"a":"$@1","f":"","b":"build"}\n1:${JSON.stringify(answer)}\n`, { headers: { 'content-type': 'text/x-component' } })
        }
        if (url.pathname === '/api/v1/me') return json({ user: { id: 'u', email: null, name: null, avatarUrl: null }, workspace: { id: 7, name: 'W', iconUrl: null, plan: 'x', subscribed: true, role: 'member' } })
        if (url.pathname === '/api/organization/v1/workspaces/7') return json({ id: 7, status: 'active', credit: { usedMicros: 0, leftMicros: 1, given: true } })
        if (url.pathname === '/api/organization/v1/workspaces/7/coworkers') return json({ agents: [{ id: SCOTT, name: 'Scott', look }] })
        return json({ error: 'unexpected' }, 500)
    }) as typeof fetch
    return { send, store, actions }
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
        expect(world.actions[0]).toMatchObject({ id: CREATE_ID, auth: 'Bearer user-token', body: [{ agentId: SCOTT, include: { memories: false, database: false, files: false } }] })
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

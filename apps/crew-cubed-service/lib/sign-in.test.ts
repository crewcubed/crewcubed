import { beforeEach, describe, expect, it } from 'vitest'

import { forgetHubActionIds } from './hub-actions.js'
import { handle } from './router.js'

const ACTION_ID = 'a'.repeat(42)
const VAULT_ACTION_ID = 'c'.repeat(42)
const DETAILS_ACTION_ID = 'd'.repeat(42)
type ActionMode = 'ok' | 'refused' | 'renamed-once' | 'gone' | 'html'

const HUB = 'https://hub.test'
const BASE = '/api/organization/v1/workspaces/7'
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_test' }

type Service = { key?: string; slug: string; name: string; status: string; toolNames: string[] }
type Paid = { id: string; slug: string; name: string; account?: string; status: string; coworkers: { id: string; name: string }[] }

const notion: Service = { slug: 'notion', name: 'Notion', status: 'needs_auth', toolNames: ['notion'] }

function fakeHub({
    role = 'admin',
    services = [notion] as Service[],
    servers = [{ name: 'notion', transport: 'http', url: 'https://mcp.notion.com/mcp' }] as { name: string; transport: string; url?: string }[],
    access = 'manage',
    paid = [] as Paid[],
    vaultAvailable = true,
    coworkerKnown = true,
    action = 'ok' as ActionMode,
    details = undefined as object | undefined,
} = {}) {
    let actionCalls = 0
    const calls: { method: string; path: string; body?: unknown; auth: string | null }[] = []
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const method = init?.method ?? 'GET'
        const body = init?.body ? JSON.parse(String(init.body)) : undefined
        calls.push({ method, path: url.pathname, body, auth: new Headers(init?.headers).get('authorization') })
        const json = (data: unknown, status = 200) => Response.json(data, { status })
        if (url.pathname === '/' && method === 'GET') return new Response('<script src="/_next/static/chunks/x.js"></script>')
        if (url.pathname === '/_next/static/chunks/x.js')
            return new Response(
                action === 'gone'
                    ? `(0,p.createServerReference)("${'b'.repeat(42)}",p.callServer,void 0,p.findSourceMapURL,"other")`
                    : `(0,p.createServerReference)("${ACTION_ID}",p.callServer,void 0,p.findSourceMapURL,"markServiceAuthorizedAction"),(0,p.createServerReference)("${VAULT_ACTION_ID}",p.callServer,void 0,p.findSourceMapURL,"markVaultEntryAuthorizedAction")${details ? `,(0,p.createServerReference)("${DETAILS_ACTION_ID}",p.callServer,void 0,p.findSourceMapURL,"getServiceDetailsAction")` : ''}`,
            )
        if (url.pathname === '/' && method === 'POST') {
            actionCalls++
            if (action === 'renamed-once' && actionCalls === 1) return new Response('Server Action unavailable.', { status: 404, headers: { 'x-nextjs-action-not-found': '1' } })
            if (action === 'html') return new Response('<html></html>', { headers: { 'content-type': 'text/html' } })
            if (new Headers(init?.headers).get('next-action') === DETAILS_ACTION_ID) return new Response(`0:{"a":"$@1","f":"","b":"build"}\n1:${JSON.stringify(details)}\n`, { headers: { 'content-type': 'text/x-component' } })
            const answer = new Headers(init?.headers).get('next-action') === VAULT_ACTION_ID ? `{"ok":${action !== 'refused'}${action === 'refused' ? ',"error":"no"' : ',"result":{}'}}` : `{"success":${action !== 'refused'}}`
            return new Response(`0:{"a":"$@1","f":"","b":"build"}\n1:${answer}\n`, { headers: { 'content-type': 'text/x-component' } })
        }
        if (url.pathname === '/api/v1/me') return json({ user: { id: 'u', email: null, name: null, avatarUrl: null }, workspace: { id: 7, name: 'W', iconUrl: null, plan: 'x', subscribed: true, role } })
        if (url.pathname === '/api/organization/v1/workspaces/7') return json({ id: 7, status: 'active', credit: { usedMicros: 0, leftMicros: 1, given: true } })
        if (url.pathname === '/api/v1/agents/c1/services') return json(services.map(s => ({ icon: null, category: 'x', installedAt: 'x', ...s })))
        if (url.pathname.startsWith('/api/v1/agents/')) return json({ error: 'Not found' }, 404)
        if (url.pathname === `${BASE}/coworkers` && method === 'GET') return json({ agents: [{ id: 'c1', name: 'Ann', space_id: 'b1' }] })
        if (url.pathname === `${BASE}/boxes/b1/members`) return json({ members: [{ userId: 'u', access }] })
        if (url.pathname === `${BASE}/coworkers/c1`) return coworkerKnown ? json({ id: 'c1', mcpServers: servers, connectors: [] }) : json({ error: 'Not found' }, 404)
        if (url.pathname === `${BASE}/tools/list_vault`) return json(vaultAvailable ? { available: true, entries: [], paidAccounts: paid, coworkers: [], canAdd: true, isAdmin: true } : { available: false, message: 'down' })
        if (url.pathname === `${BASE}/tools/attach_vault_entry`) return json({ id: body.entryId })
        return json({ error: 'unexpected' }, 500)
    }) as typeof fetch
    return { send, calls }
}

const req = (method: string, path: string, body?: unknown) =>
    new Request(`https://service.test${path}`, { method, headers: { authorization: 'Bearer user-token', 'x-workspace-id': '7', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })

const target = async (hub: ReturnType<typeof fakeHub>, key = 'notion', env: Record<string, string> = ENV) => {
    const res = await handle(req('GET', `/v1/crew-members/c1/sign-in/${encodeURIComponent(key)}`), env, hub.send)
    return { status: res.status, body: await res.json() }
}

describe('where a Crew Member signs in to an app', () => {
    it("answers the app's own server, read with the caller's session", async () => {
        const hub = fakeHub()
        expect(await target(hub)).toEqual({ status: 200, body: { kind: 'oauth', serverName: 'notion', mcpUrl: 'https://mcp.notion.com/mcp' } })
        expect(hub.calls.find(c => c.path === '/api/v1/agents/c1/services')?.auth).toBe('Bearer user-token')
        expect(hub.calls.find(c => c.path === `${BASE}/coworkers/c1`)?.auth).toBe('Bearer rko_test')
    })

    it("answers the sign-in the hub holds for the app, as the web app's Connect button reads it", async () => {
        const hub = fakeHub({ servers: [], details: { oauth: { serverName: 'elevenlabs', url: 'https://api.elevenlabs.io/mcp' } } })
        expect(await target(hub)).toEqual({ status: 200, body: { kind: 'oauth', serverName: 'elevenlabs', mcpUrl: 'https://api.elevenlabs.io/mcp' } })
        const call = hub.calls.find(c => c.method === 'POST' && c.path === '/')
        expect(call?.auth).toBe('Bearer user-token')
        expect(call?.body).toEqual(['c1', 'notion'])
    })

    it("guesses from the Crew Member's servers when the hub holds no usable sign-in", async () => {
        for (const details of [{ oauth: null }, { oauth: { serverName: 'x', url: 'https://x.test/${RERUN_SVC_X}' } }, { oauth: { serverName: 'x', url: 'stdio' } }]) {
            forgetHubActionIds()
            expect((await target(fakeHub({ details }))).body).toEqual({ kind: 'oauth', serverName: 'notion', mcpUrl: 'https://mcp.notion.com/mcp' })
        }
    })

    it('finds the server of a second account by its key', async () => {
        const hub = fakeHub({
            services: [{ ...notion, status: 'active' }, { key: 'notion@k3x9ab', slug: 'notion', name: 'Notion', status: 'needs_auth', toolNames: ['notion-k3x9ab'] }],
            servers: [{ name: 'notion', transport: 'http', url: 'https://mcp.notion.com/mcp' }, { name: 'notion-k3x9ab', transport: 'http', url: 'https://mcp.notion.com/mcp' }],
        })
        expect((await target(hub, 'notion@k3x9ab')).body).toEqual({ kind: 'oauth', serverName: 'notion-k3x9ab', mcpUrl: 'https://mcp.notion.com/mcp' })
    })

    it('refuses an app that is not waiting on a sign-in', async () => {
        const res = await target(fakeHub({ services: [{ ...notion, status: 'active' }] }))
        expect(res).toMatchObject({ status: 409, body: { error: { code: 'notWaitingOnSignIn' } } })
        expect((await target(fakeHub(), 'linear')).body.error.code).toBe('notWaitingOnSignIn')
    })

    it('refuses when the app has no server, several, or one only the engine can reach', async () => {
        expect((await target(fakeHub({ servers: [] }))).body.error.code).toBe('signInUnknown')
        expect((await target(fakeHub({ servers: [{ name: 'notion', transport: 'stdio' }] }))).body.error.code).toBe('signInUnknown')
        expect((await target(fakeHub({ services: [{ ...notion, toolNames: ['notion', 'notion-files'] }], servers: [{ name: 'notion', transport: 'http', url: 'https://a.test' }, { name: 'notion-files', transport: 'http', url: 'https://b.test' }] }))).body.error.code).toBe('signInUnknown')
        const secret = await target(fakeHub({ servers: [{ name: 'notion', transport: 'http', url: 'https://x.test/${RERUN_SVC_NOTION_TOKEN}' }] }))
        expect(secret).toMatchObject({ status: 409, body: { error: { code: 'signInUnknown' } } })
        expect(JSON.stringify(secret.body)).not.toContain('RERUN_SVC')
    })

    it('says a Crew Member the caller cannot reach is not found', async () => {
        const res = await handle(req('GET', '/v1/crew-members/other/sign-in/notion'), ENV, fakeHub().send)
        expect(res.status).toBe(404)
        expect(((await res.json()) as { error: { code: string } }).error.code).toBe('crewMemberNotFound')
        expect((await target(fakeHub({ coworkerKnown: false }))).body.error.code).toBe('crewMemberNotFound')
    })

    it("lets a member who manages the Crew Member's Box through, and no one else", async () => {
        expect((await target(fakeHub({ role: 'member', access: 'manage' }))).status).toBe(200)
        const refused = await target(fakeHub({ role: 'member', access: 'use' }))
        expect(refused).toMatchObject({ status: 403, body: { error: { code: 'noBoxAccess' } } })
        const admin = fakeHub({ role: 'admin', access: 'use' })
        expect((await target(admin)).status).toBe(200)
        expect(admin.calls.some(c => c.path.endsWith('/members'))).toBe(false)
    })
})

describe('marking an app connected after the sheet signed in', () => {
    beforeEach(() => forgetHubActionIds())
    const mark = (hub: ReturnType<typeof fakeHub>, key = 'notion') => handle(req('POST', `/v1/crew-members/c1/sign-in/${encodeURIComponent(key)}`), ENV, hub.send)

    it("runs the web app's action as the person, with the id found in the hub's scripts", async () => {
        const hub = fakeHub()
        expect((await mark(hub)).status).toBe(204)
        const call = hub.calls.find(c => c.method === 'POST' && c.path === '/')
        expect(call?.auth).toBe('Bearer user-token')
        expect(call?.body).toEqual(['c1', 'notion'])
    })

    it('finds the action again once after a deploy renamed it', async () => {
        const hub = fakeHub({ action: 'renamed-once' })
        expect((await mark(hub)).status).toBe(204)
        expect(hub.calls.filter(c => c.path === '/_next/static/chunks/x.js')).toHaveLength(2)
    })

    it("says Crew Cubed needs an update when the hub's action is gone or answers in another shape", async () => {
        for (const action of ['gone', 'html'] as const) {
            const res = await mark(fakeHub({ action }))
            expect(res.status).toBe(503)
            expect(((await res.json()) as { error: { code: string } }).error.code).toBe('hubChanged')
        }
    })

    it('reports a refusal of the action, an app not waiting, a paid app and a member without manage', async () => {
        expect((await mark(fakeHub({ action: 'refused' }))).status).toBe(503)
        expect((await mark(fakeHub({ services: [{ ...notion, status: 'active' }] }))).status).toBe(409)
        expect((await mark(fakeHub({ services: [{ slug: 'linkedin-pro', name: 'LinkedIn Pro', status: 'needs_auth', toolNames: [] }] }), 'linkedin-pro')).status).toBe(409)
        const refused = fakeHub({ role: 'member', access: 'use' })
        expect((await mark(refused)).status).toBe(403)
        expect(refused.calls.some(c => c.method === 'POST' && c.path === '/')).toBe(false)
    })
})

// [CREW-CUBED] An app of the workspace's Vault signed in from the phone's Apps screen.
describe('marking a Vault app connected after the sheet signed in', () => {
    beforeEach(() => forgetHubActionIds())
    const markVault = (hub: ReturnType<typeof fakeHub>, entryId = 'v1') => handle(req('POST', `/v1/vault/${encodeURIComponent(entryId)}/signed-in`), ENV, hub.send)

    it("runs the Vault's own action as the person, with the entry's id", async () => {
        const hub = fakeHub()
        expect((await markVault(hub)).status).toBe(204)
        const call = hub.calls.find(c => c.method === 'POST' && c.path === '/')
        expect(call?.auth).toBe('Bearer user-token')
        expect(call?.body).toEqual(['v1'])
    })

    it("reports the hub's refusal, and a hub that changed", async () => {
        expect((await markVault(fakeHub({ action: 'refused' }))).status).toBe(503)
        forgetHubActionIds()
        const gone = await markVault(fakeHub({ action: 'gone' }))
        expect(gone.status).toBe(503)
        expect(((await gone.json()) as { error: { code: string } }).error.code).toBe('hubChanged')
    })
})

describe("a paid app's accounts", () => {
    const linkedin: Service = { slug: 'linkedin-pro', name: 'LinkedIn Pro', status: 'needs_auth', toolNames: ['linkedin_pro'] }
    const accounts: Paid[] = [
        { id: 'conn-1', slug: 'linkedin', name: 'LinkedIn', account: 'Ann Smith', status: 'connected', coworkers: [] },
        { id: 'conn-2', slug: 'linkedin', name: 'LinkedIn', status: 'needs_reconnect', coworkers: [] },
        { id: 'conn-3', slug: 'linkedin', name: 'LinkedIn', account: 'Held', status: 'connected', coworkers: [{ id: 'c1', name: 'Ann' }] },
        { id: 'conn-4', slug: 'whatsapp', name: 'WhatsApp', status: 'connected', coworkers: [] },
    ]

    it("lists the workspace's connected accounts of that app the Crew Member does not hold", async () => {
        expect(await target(fakeHub({ services: [linkedin], paid: accounts }), 'linkedin-pro')).toEqual({ status: 200, body: { kind: 'app', accounts: [{ id: 'conn-1', name: 'LinkedIn', account: 'Ann Smith' }] } })
    })

    it('lists none when there are none or the Vault cannot be read', async () => {
        expect((await target(fakeHub({ services: [linkedin] }), 'linkedin-pro')).body).toEqual({ kind: 'app', accounts: [] })
        expect((await target(fakeHub({ services: [linkedin], paid: accounts, vaultAvailable: false }), 'linkedin-pro')).body).toEqual({ kind: 'app', accounts: [] })
    })

    it('lends the picked account after the manage check', async () => {
        const hub = fakeHub({ role: 'member' })
        const res = await handle(req('POST', '/v1/crew-members/c1/accounts', { entryId: 'conn-1' }), ENV, hub.send)
        expect(res.status).toBe(204)
        expect(hub.calls.find(c => c.path.endsWith('/tools/attach_vault_entry'))?.body).toEqual({ entryId: 'conn-1', agentId: 'c1' })
    })

    it('refuses to lend for a member without manage, a bad body, or while writes are paused', async () => {
        const refused = fakeHub({ role: 'member', access: 'use' })
        expect((await handle(req('POST', '/v1/crew-members/c1/accounts', { entryId: 'conn-1' }), ENV, refused.send)).status).toBe(403)
        expect(refused.calls.some(c => c.path.endsWith('/attach_vault_entry'))).toBe(false)
        expect((await handle(req('POST', '/v1/crew-members/c1/accounts', {}), ENV, fakeHub().send)).status).toBe(400)
        expect((await handle(req('POST', '/v1/crew-members/c1/accounts', { entryId: 'conn-1' }), { ...ENV, SERVICE_PAUSED: 'writes' }, fakeHub().send)).status).toBe(503)
    })
})

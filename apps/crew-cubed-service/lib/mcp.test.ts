import { afterEach, describe, expect, it, vi } from 'vitest'

import { handleMcp, tokenKey, tokenOf, type ChiefEnv } from './mcp.js'
import { fakeHub, HUB, KV, type FakeHubOptions } from './test-hub.js'

const TOKEN = 'A'.repeat(21) + '_' + 'b'.repeat(21)
const ENV: ChiefEnv = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_app', ORG_KEY_CHIEF: 'rko_chief', KV_REST_API_URL: KV, KV_REST_API_TOKEN: 't' }
const NOW = () => new Date('2026-12-15T12:00:00Z')

function setup(options: FakeHubOptions = {}, record: unknown = { workspaceId: 7 }) {
    const hub = fakeHub(options)
    if (record !== null) hub.kv.set(tokenKey(TOKEN), { value: typeof record === 'string' ? record : JSON.stringify(record), ttl: -1 })
    // The live link of the workspace, as the sweep records it.
    if (record !== null) hub.kv.set('chieflink:v1:7', { value: JSON.stringify({ chiefId: 'chief', entryId: 'v', hash: tokenKey(TOKEN).split(':').pop(), pending: null, issuedAt: 1, checkedAt: 1, takenBack: false }), ttl: -1 })
    const post = (message: unknown, env: ChiefEnv = ENV, path = `/mcp/v1/${TOKEN}`) =>
        handleMcp(new Request(`https://service.test${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof message === 'string' ? message : JSON.stringify(message) }), env, hub.send, NOW, async () => {})
    const call = async (name: string, args: unknown = {}, env?: ChiefEnv) => (await (await post({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, env)).json()) as { result: { content: { text: string }[]; isError?: boolean; structuredContent?: unknown } }
    return { hub, post, call }
}

const errorOf = (answer: { result: { content: { text: string }[]; isError?: boolean } }) => (answer.result.isError ? (JSON.parse(answer.result.content[0]?.text ?? '{}').error as string) : undefined)

afterEach(() => vi.restoreAllMocks())

describe('the MCP door', () => {
    it('reads the token from the path and from the rewrite', () => {
        expect(tokenOf(new URL(`https://s.test/mcp/v1/${TOKEN}`))).toBe(TOKEN)
        expect(tokenOf(new URL(`https://s.test/api/mcp?token=${TOKEN}`))).toBe(TOKEN)
        expect(tokenOf(new URL('https://s.test/api/v1'))).toBeNull()
    })

    it('starts a session and lists ten tools', async () => {
        const { post } = setup()
        const init = await (await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } })).json()
        expect(init.result).toMatchObject({ protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'crew-cubed' } })
        expect((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202)
        expect((await (await post({ jsonrpc: '2.0', id: 2, method: 'ping' })).json()).result).toEqual({})
        const list = await (await post({ jsonrpc: '2.0', id: 3, method: 'tools/list' })).json()
        expect(list.result.tools.map((tool: { name: string }) => tool.name)).toHaveLength(10)
        expect((await (await post({ jsonrpc: '2.0', id: 4, method: 'resources/list' })).json()).error.code).toBe(-32601)
    })

    it('runs a tool for the workspace of the token only, with the chief key', async () => {
        const { call, hub } = setup()
        const answer = await call('crew_list_depts', { workspaceId: 99 })
        expect(answer.result.structuredContent).toEqual({ depts: [{ id: 'b1', name: 'Crew HQ', crewMembers: 1 }, { id: 'b2', name: 'Front Desk', crewMembers: 0 }] })
        const hubCalls = hub.calls.filter(c => c.path.startsWith('/api/organization'))
        expect(hubCalls.every(c => c.path.includes('/workspaces/7') && c.auth === 'Bearer rko_chief')).toBe(true)
    })

    it('answers 404 to a missing, malformed or unknown token, and 405 to GET', async () => {
        expect((await setup().post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, ENV, '/mcp/v1/short')).status).toBe(404)
        expect((await setup({}, null).post({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).status).toBe(404)
        expect((await setup({}, 'not json').post({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).status).toBe(404)
        expect((await setup({}, { workspaceId: 'seven' }).post({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).status).toBe(404)
        const get = await handleMcp(new Request(`https://service.test/mcp/v1/${TOKEN}`), ENV, fakeHub().send, NOW)
        expect(get.status).toBe(405)
        expect(get.headers.get('allow')).toBe('POST')
    })

    it('refuses batches and bad JSON', async () => {
        const { post } = setup()
        expect((await (await post([{ jsonrpc: '2.0', id: 1, method: 'ping' }])).json()).error.code).toBe(-32600)
        expect((await (await post('{nope')).json()).error.code).toBe(-32700)
    })

    it('fails closed when the store is down', async () => {
        const { post } = setup({ kvDown: true })
        expect((await (await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).json()).error.code).toBe(-32603)
    })

    it('when paused, still starts and lists, and every call answers paused', async () => {
        for (const env of [{ ...ENV, CHIEF_MCP_PAUSED: 'on' }, { ...ENV, ORG_KEY_CHIEF: undefined }, { ...ENV, SERVICE_PAUSED: 'all' }]) {
            const { post, call, hub } = setup({ kvDown: env.CHIEF_MCP_PAUSED === 'on' })
            expect((await (await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, env)).json()).result.tools).toHaveLength(10)
            const answer = await call('crew_status', { topic: 'depts' }, env)
            expect(answer.result.isError).toBe(true)
            expect(errorOf(answer)).toContain('paused')
            expect(hub.calls.some(c => c.path.startsWith('/api/organization'))).toBe(false)
        }
    })

    it('with writes paused, refuses only the tools that change things', async () => {
        const { call } = setup()
        const env = { ...ENV, SERVICE_PAUSED: 'writes' }
        expect(errorOf(await call('crew_create_dept', { name: 'Ops' }, env))).toContain('paused')
        expect(errorOf(await call('crew_list_depts', {}, env))).toBeUndefined()
    })

    it('refuses a workspace that is not active', async () => {
        const { call } = setup({ status: 'archived' })
        expect(errorOf(await call('crew_list_depts'))).toBe('This workspace is not active, so Crew Cubed tools cannot change it.')
    })

    it('stops a workspace after 40 hub calls or 30 calls a minute, and the key after 75, with nothing taken from the key for a workspace over its share', async () => {
        const { call, hub } = setup()
        const minute = Math.floor(NOW().getTime() / 60_000)
        for (let i = 0; i < 20; i++) expect(errorOf(await call('crew_list_depts'))).toBeUndefined()
        for (let i = 0; i < 12; i++) expect(errorOf(await call('crew_list_depts'))).toContain('used a lot')
        expect(hub.kv.get(`chiefrl:v1:key:m:${minute}`)?.value).toBe('40')
        expect(hub.kv.get(`chiefrl:v1:ws:7:hub:m:${minute}`)?.value).toBe('50')

        const key = setup()
        key.hub.kv.set(`chiefrl:v1:key:m:${Math.floor(NOW().getTime() / 60_000)}`, { value: '74', ttl: 120 })
        expect(errorOf(await key.call('crew_install_template', { templateId: 't-barber', deptId: 'b2' }))).toContain('used a lot')
        expect(key.hub.calls.some(c => c.method === 'POST' && c.path.endsWith('/templates'))).toBe(false)
    })

    it('gives every counter a lifetime', async () => {
        const { call, hub } = setup()
        await call('crew_list_depts')
        const counters = [...hub.kv].filter(([key]) => key.startsWith('chiefrl:'))
        expect(counters.map(([key]) => key).sort()).toEqual([`chiefrl:v1:key:m:${Math.floor(NOW().getTime() / 60_000)}`, `chiefrl:v1:ws:7:d:2026-12-15`, `chiefrl:v1:ws:7:hub:m:${Math.floor(NOW().getTime() / 60_000)}`, `chiefrl:v1:ws:7:m:${Math.floor(NOW().getTime() / 60_000)}`])
        expect(counters.every(([, entry]) => entry.ttl > 0)).toBe(true)
    })

    it('never writes the token to a log', async () => {
        const lines: string[] = []
        for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void lines.push(args.map(String).join(' ')))
        const ok = setup()
        await ok.call('crew_list_depts')
        await setup({ install: 'error' }).call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })
        await setup({ install: 'timeout' }).call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })
        await setup({}, null).post({ jsonrpc: '2.0', id: 1, method: 'tools/call' })
        await setup().post({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'crew_status', arguments: { topic: 'depts' } } }, ENV, `/api/mcp?token=${TOKEN}`)
        expect(lines.length).toBeGreaterThan(3)
        for (const line of lines) expect(line).not.toContain(TOKEN)
        expect(JSON.parse(lines[0] as string)).toMatchObject({ chief: 'tool', ws: 7, tool: 'crew_list_depts', code: 'ok' })
    })
})

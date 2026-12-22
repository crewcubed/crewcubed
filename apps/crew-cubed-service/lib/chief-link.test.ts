import { afterEach, describe, expect, it, vi } from 'vitest'

import { CHIEF_DESCRIPTION } from '@rerun/contracts'
import { ensureChiefLink, linkRolloutOf, sweepChiefLinks, tokenKey } from './chief-link.js'
import { orgClient } from './hub.js'
import { handleMcp } from './mcp.js'
import { upstash } from './redis.js'
import { handle } from './router.js'
import { fakeHub, HUB, KV, type FakeHubOptions } from './test-hub.js'

const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_app', ORG_KEY_CHIEF: 'rko_chief', KV_REST_API_URL: KV, KV_REST_API_TOKEN: 't' }
const SETTINGS = { serviceOrigin: 'https://service.test', rotateBefore: 0 }
const DAY = 24 * 60 * 60
const NOW = 1_800_000_000

function setup(options: FakeHubOptions = {}) {
    const hub = fakeHub(options)
    const org = orgClient({ origin: HUB, orgKey: 'rko_app', fetch: hub.send })
    const redis = upstash({ url: KV, token: 't', fetch: hub.send })
    const added = () => hub.calls.filter(call => call.path.endsWith('/tools/add_vault_entry')).map(call => call.body as { url: string; name: string; agentIds: string[]; sharedWithAll?: boolean })
    const doorAt = async (url: string) => (await handleMcp(new Request(url, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }), ENV, hub.send)).status
    return { hub, org, redis, added, doorAt, ensure: (at = NOW, settings = SETTINGS) => ensureChiefLink(org, redis, 7, at, settings) }
}
const ours = (hub: ReturnType<typeof fakeHub>) => hub.state.vault.filter(entry => entry.name.startsWith('Crew Cubed tools')).map(entry => entry.name)

afterEach(() => vi.restoreAllMocks())

describe("Chief's tool link", () => {
    it('is lent to Chief alone, works at our door, and works already while the hub dials it', async () => {
        const dialled: number[] = []
        const t = setup({ onDial: async url => void dialled.push(await t.doorAt(url)) })
        expect(await t.ensure()).toBe('issued')
        const [link] = t.added()
        expect(link).toEqual({ kind: 'mcp', name: 'Crew Cubed tools', url: expect.stringMatching(/^https:\/\/service\.test\/mcp\/v1\/[A-Za-z0-9_-]{43}$/), agentIds: ['chief'] })
        expect(dialled).toEqual([200])
        expect(await t.doorAt(link!.url)).toBe(200)
        expect(await t.ensure()).toBe('current')
        expect(t.added()).toHaveLength(1)
    })

    it('keeps the secret out of the store', async () => {
        const t = setup()
        await t.ensure()
        const token = t.added()[0]!.url.split('/').pop() as string
        expect([...t.hub.kv].flatMap(([key, { value }]) => [key, value]).some(text => text.includes(token))).toBe(false)
    })

    it('replaces a link made by hand, and one issued before the rotation date: the old address stops', async () => {
        const byHand = `https://service.test/mcp/v1/${'h'.repeat(43)}`
        const t = setup({ vault: [{ id: 'old', kind: 'mcp', name: 'Crew Cubed tools', status: 'active', coworkers: [{ id: 'chief', name: 'Chief' }] }] })
        t.hub.kv.set(tokenKey('h'.repeat(43)), { value: '{"workspaceId":7}', ttl: -1 })
        expect(await t.doorAt(byHand)).toBe(404)
        expect(await t.ensure()).toBe('issued')
        expect(ours(t.hub)).toEqual(['Crew Cubed tools 2'])
        expect(await t.doorAt(byHand)).toBe(404)

        expect(await t.ensure(NOW + 10, { ...SETTINGS, rotateBefore: NOW + 5 })).toBe('issued')
        expect(ours(t.hub)).toEqual(['Crew Cubed tools'])
        expect(await Promise.all(t.added().map(link => t.doorAt(link.url)))).toEqual([404, 200])
        expect(await t.ensure(NOW + 20, { ...SETTINGS, rotateBefore: NOW + 5 })).toBe('current')
    })

    it('never touches another entry of the Vault', async () => {
        const t = setup({ vault: [{ id: 'x', kind: 'mcp', name: 'Their server', status: 'active' }, { id: 'y', kind: 'service', name: 'Crew Cubed tools', slug: 'gmail', status: 'active' }] })
        await t.ensure()
        expect(t.hub.state.vault.map(entry => entry.id).slice(0, 2)).toEqual(['x', 'y'])
        expect(t.hub.calls.some(call => call.path.endsWith('delete_vault_entry'))).toBe(false)
    })

    it.each(['deleted', 'taken away from Chief'])('stays gone, and dead, once an admin has %s it', async how => {
        const t = setup()
        await t.ensure()
        if (how === 'deleted') t.hub.state.vault = []
        else t.hub.state.vault[0]!.coworkers = []
        expect(await t.ensure(NOW + DAY)).toBe('takenBack')
        expect(await t.doorAt(t.added()[0]!.url)).toBe(404)
        expect(await t.ensure(NOW + 2 * DAY, { ...SETTINGS, rotateBefore: NOW + DAY })).toBe('takenBack')
        expect(t.added()).toHaveLength(1)
    })

    it('gives a newcomer called Chief nothing while the one we know is there', async () => {
        const t = setup()
        await t.ensure()
        t.hub.state.agents.unshift({ id: 'fake', name: 'Chief', space_id: 'b2' })
        expect(await t.ensure(NOW + DAY)).toBe('current')
        t.hub.state.agents = t.hub.state.agents.filter(agent => agent.id === 'fake')
        expect(await t.ensure(NOW + 2 * DAY)).toBe('issued')
        expect(await Promise.all(t.added().map(link => t.doorAt(link.url)))).toEqual([404, 200])
    })

    it('leaves the working link alone when the new one cannot be added', async () => {
        const t = setup()
        await t.ensure()
        const failing = fakeHub({ addVault: 'error', vault: t.hub.state.vault })
        for (const [key, value] of t.hub.kv) failing.kv.set(key, value)
        const org = orgClient({ origin: HUB, orgKey: 'rko_app', fetch: failing.send })
        await expect(ensureChiefLink(org, upstash({ url: KV, token: 't', fetch: failing.send }), 7, NOW + 10, { ...SETTINGS, rotateBefore: NOW + 5 })).rejects.toThrow()
        const status = async (url: string) => (await handleMcp(new Request(url, { method: 'POST', body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' }), ENV, failing.send)).status
        expect(await status(t.added()[0]!.url)).toBe(200)
        expect(await status((failing.calls.find(call => call.path.endsWith('add_vault_entry'))!.body as { url: string }).url)).toBe(404)
    })

    it('clears what a lost answer left behind', async () => {
        const lost = setup({ addVault: 'lost' })
        await expect(lost.ensure()).rejects.toThrow()
        const t = setup({ vault: lost.hub.state.vault })
        expect(await t.ensure()).toBe('issued')
        expect(ours(t.hub)).toEqual(['Crew Cubed tools 2'])
    })

    it('is replaced after a day, and a day later at most while Chief works', async () => {
        const t = setup()
        await t.ensure()
        expect(await t.ensure(NOW + DAY)).toBe('current')
        const chief = t.hub.state.agents.find(agent => agent.id === 'chief')!
        chief.status = 'working'
        expect(await t.ensure(NOW + DAY + 60)).toBe('working')
        chief.status = 'idle'
        expect(await t.ensure(NOW + DAY + 120)).toBe('issued')
        chief.status = 'working'
        expect(await t.ensure(NOW + 3 * DAY + 180)).toBe('issued')
        expect(await Promise.all(t.added().map(link => t.doorAt(link.url)))).toEqual([404, 404, 200])
    })

    it("switches off, once, the tool that lets Chief build a Crew Member no admin saw", async () => {
        const t = setup()
        await t.ensure()
        const off = () => t.hub.calls.filter(call => call.method === 'PATCH')
        expect(off()).toMatchObject([{ path: expect.stringMatching(/\/coworkers\/chief$/), body: { tools: { createAgent: false } } }])
        await t.ensure(NOW + 60)
        await t.ensure(NOW + 2 * DAY)
        expect(off()).toHaveLength(1)
        // A link given before this existed gets it on the next look.
        const { ownCreateOff: _, ...before } = JSON.parse(t.hub.kv.get('chieflink:v1:7')!.value)
        t.hub.kv.set('chieflink:v1:7', { value: JSON.stringify(before), ttl: -1 })
        await sweepChiefLinks(t.org, t.redis, NOW + 2 * DAY + 60, 'all', SETTINGS)
        expect(off()).toHaveLength(2)
    })

    it.each(['another Crew Member', 'everyone'])('is replaced once %s has it too', async who => {
        const t = setup()
        await t.ensure()
        const entry = t.hub.state.vault[0]!
        if (who === 'everyone') entry.sharedWithAll = true
        else entry.coworkers.push({ id: 'n', name: 'Nora' })
        expect(await t.ensure(NOW + DAY)).toBe('issued')
        expect(t.hub.state.vault).toMatchObject([{ sharedWithAll: false, coworkers: [{ id: 'chief' }] }])
        expect(await Promise.all(t.added().map(link => t.doorAt(link.url)))).toEqual([404, 200])
    })

    it('goes to the oldest Chief at first sight, not to a duplicate of him', async () => {
        const t = setup({ agents: [{ id: 'copy', name: 'Chief', description: CHIEF_DESCRIPTION, created_at: '2026-12-20' }, { id: 'chief', name: 'Chief', description: CHIEF_DESCRIPTION, created_at: '2026-12-14' }] })
        await t.ensure()
        expect(t.added()[0]!.agentIds).toEqual(['chief'])
    })

    it('does not take a Vault that could not read its crew for a link taken back', async () => {
        const t = setup()
        await t.ensure()
        const blip = fakeHub({ vaultCrewUnread: true, vault: t.hub.state.vault })
        for (const [key, value] of t.hub.kv) blip.kv.set(key, value)
        await expect(ensureChiefLink(orgClient({ origin: HUB, orgKey: 'rko_app', fetch: blip.send }), upstash({ url: KV, token: 't', fetch: blip.send }), 7, NOW + DAY, SETTINGS)).rejects.toThrow('did not list Chief')
        expect(JSON.parse(blip.kv.get('chieflink:v1:7')!.value).takenBack).toBe(false)
    })

    it('stops when Chief is deleted, and comes back with a new Chief', async () => {
        const t = setup()
        await t.ensure()
        const agents = t.hub.state.agents
        t.hub.state.agents = []
        expect(await t.ensure(NOW + DAY)).toBe('noChief')
        expect(await t.doorAt(t.added()[0]!.url)).toBe(404)
        t.hub.state.agents = agents
        expect(await t.ensure(NOW + DAY)).toBe('issued')
    })

    it('answers why it did nothing', async () => {
        expect(await setup({ agents: [{ id: 'n', name: 'Nora' }] }).ensure()).toBe('noChief')
        expect(await setup({ vaultMissing: true }).ensure()).toBe('noVault')
        const t = setup()
        t.hub.kv.set('chieflink:v1:lock:7', { value: 'other', ttl: 9 })
        expect(await t.ensure()).toBe('locked')
        expect(t.hub.kv.get('chieflink:v1:lock:7')?.value).toBe('other')
    })
})

describe('the link sweep', () => {
    const sweep = (t: ReturnType<typeof setup>, rollout: string | undefined, at = NOW) => sweepChiefLinks(t.org, t.redis, at, linkRolloutOf(rollout), SETTINGS)

    it('reaches nobody until the rollout names them', async () => {
        const t = setup()
        for (const rollout of [undefined, '', '6', 'everyone']) expect(await sweep(t, rollout)).toEqual({ visited: 0, outcomes: {}, more: false })
        expect(t.added()).toEqual([])
        expect(await sweep(t, ' 7 , 9')).toEqual({ visited: 1, outcomes: { issued: 1 }, more: false })
    })

    it('with `all` visits active, running workspaces once a day', async () => {
        const t = setup()
        expect((await sweep(t, 'all')).outcomes).toEqual({ issued: 1 })
        expect((await sweep(t, 'all', NOW + 60)).visited).toBe(0)
        expect((await sweep(t, 'all', NOW + DAY)).outcomes).toEqual({ current: 1 })
        expect((await sweep(setup({ status: 'suspended' }), 'all')).visited).toBe(0)
        expect((await sweep(setup({ machine: 'stopped' }), 'all')).visited).toBe(0)
    })

    it('goes on after a failure and logs no address', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
        const t = setup({ addVault: 'error' })
        expect((await sweep(t, 'all')).outcomes).toEqual({ failed: 1 })
        expect(JSON.stringify(logged.mock.calls)).not.toContain('/mcp/v1/')
        // It waits before it tries this one again, so it never holds up the others.
        expect((await sweep(t, 'all', NOW + 60)).visited).toBe(0)
    })
})

describe('the sweep address', () => {
    const ask = (env: Record<string, string>, secret?: string) => handle(new Request('https://service.test/v1/chief/links/sweep', { headers: secret ? { authorization: `Bearer ${secret}` } : {} }), { ...ENV, CRON_SECRET: 's', ...env }, fakeHub().send)

    it('answers only the scheduler, and reaches nobody by default', async () => {
        vi.spyOn(console, 'log').mockImplementation(() => {})
        expect((await ask({})).status).toBe(401)
        expect((await ask({}, 'wrong')).status).toBe(401)
        expect(await (await ask({}, 's')).json()).toEqual({ visited: 0, outcomes: {}, more: false })
        expect(await (await ask({ CHIEF_LINK_ROLLOUT: '7' }, 's')).json()).toEqual({ visited: 1, outcomes: { issued: 1 }, more: false })
        expect((await ask({ CHIEF_LINK_ROTATE_BEFORE: 'soon' }, 's')).status).toBe(503)
    })
})

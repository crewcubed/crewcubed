// One-Card Setup and the settings links, from Chief's call to an admin's tap (docs/crew-cubed/designs/chief-setup-and-coach.md).
import { readFileSync } from 'node:fs'

import { SETTINGS_SCREENS } from '@rerun/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { tokenKey } from './chief-link.js'
import { SETUP_START_MS } from './chief-setup.js'
import { handleMcp } from './mcp.js'
import { handle } from './router.js'
import { fakeHub, HUB, KV, type FakeHubOptions } from './test-hub.js'

const TOKEN = 'A'.repeat(43)
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_app', ORG_KEY_CHIEF: 'rko_chief', KV_REST_API_URL: KV, KV_REST_API_TOKEN: 't', CHIEF_CREW_ROLLOUT: 'all', CHIEF_NEXT_ROLLOUT: '7', SERVICE_ORIGIN: 'https://service.test' }
const RULES = 'You answer calls for the shop, kindly, and never promise a price.'
const member = (name: string, dept = 'Front Desk') => ({ name, description: `${name} does one thing`, instructions: `${RULES} You are ${name}.`, dept })
const BARBER = { newDepts: ['The Chair'], coreCrew: { templateId: 't-barber', dept: 'The Chair' }, members: [member('Nora', 'the chair'), member('Otto')] }

afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
})

type Card = { id: string; title: string; rows: { label: string; value: string; long: boolean }[] }

function setup(options: FakeHubOptions = {}, env: Record<string, string> = ENV) {
    vi.useFakeTimers({ now: new Date('2026-12-23T12:00:00Z'), toFake: ['Date'] })
    vi.spyOn(console, 'info').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const hub = fakeHub(options)
    hub.kv.set(tokenKey(TOKEN), { value: '{"workspaceId":7}', ttl: -1 })
    hub.kv.set('chieflink:v1:7', { value: JSON.stringify({ chiefId: 'chief', entryId: 'v5', hash: tokenKey(TOKEN).split(':').pop(), pending: null, issuedAt: 1, checkedAt: 1, takenBack: false }), ttl: -1 })
    const pass = (ms: number) => void vi.setSystemTime(Date.now() + ms)
    const chief = async (name: string, args: unknown) => {
        const res = await handleMcp(new Request(`https://service.test/mcp/v1/${TOKEN}`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env, hub.send, () => new Date(), async ms => pass(ms))
        const { result } = (await res.json()) as any
        return { text: result.content[0].text as string, data: result.structuredContent, error: result.isError === true }
    }
    const person = async (method: string, path: string, over = env) => (await (await handle(new Request(`https://service.test${path}`, { method, headers: { authorization: 'Bearer person', 'x-workspace-id': '7' } }), over, hub.send)).json()) as any
    const card = async () => (await person('GET', '/v1/chief/requests')).requests[0] as Card | undefined
    const approve = async (over?: Record<string, string>) => person('POST', `/v1/chief/requests/${(await card())?.id}/approve`, over)
    const writes = () => hub.calls.filter(call => call.method !== 'GET' && call.path.startsWith('/api/organization'))
    return { hub, chief, card, approve, writes, pass }
}

describe('One-Card Setup', () => {
    it('shows everything on one card, writes nothing before the tap, then makes it all', async () => {
        const t = setup()
        expect((await t.chief('crew_set_up', BARBER)).data.state).toBe('waiting')
        expect(t.writes()).toEqual([])
        const card = await t.card()
        expect(card?.title).toBe('Set up 4 Crew Members')
        const rows = Object.fromEntries(card?.rows.map(row => [row.label, row]) ?? [])
        expect(rows['New Depts.']?.value).toBe('The Chair')
        expect(rows['Core Crew']?.value).toBe('Core Crew · Barbershops, in The Chair')
        expect(rows['Its Crew Members']?.value).toContain('Grace: Booking desk assistant')
        expect(rows.Nora?.value).toContain('In The Chair')
        expect(rows['Instructions of Otto']).toMatchObject({ value: BARBER.members[1]?.instructions, long: true })

        t.pass(60_000)
        expect(await t.approve()).toEqual({ state: 'done', text: 'Made: the Dept. The Chair, Core Crew · Barbershops, Nora, Otto.' })
        const made = t.writes().filter(call => call.path.endsWith('/coworkers')).map(call => (call.body as any).spaceId)
        expect(made).toEqual(['b3', 'b2'])
        expect(t.hub.calls.every(call => call.method !== 'DELETE')).toBe(true)
    })

    const SORTED = { newDepts: ['Office'], coreCrew: { templateId: 't-barber', dept: 'Front Desk', places: [{ member: 'stella', dept: 'office' }] }, members: [member('Nora', 'Office')] }
    const moves = (t: ReturnType<typeof setup>) => t.writes().filter(call => call.method === 'PATCH')

    it('dresses each of the Core Crew in its own cube, from both cards', async () => {
        const pictures = ['Grace', 'Stella', 'Roger'].map(name => ({ id: `img-${name}`, name }))
        for (const [name, args] of [['crew_set_up', SORTED], ['crew_install_template', { templateId: 't-barber', deptId: 'b2' }]] as const) {
            const t = setup({ pictures })
            await t.chief(name, args)
            await t.approve()
            expect(moves(t).flatMap(({ body }) => ((body as any).imageId ? [(body as any).imageId] : [])).sort()).toEqual(['img-Grace', 'img-Stella'])
        }
    })

    it('puts each of the Core Crew in the Dept. of its work, on the same card', async () => {
        const t = setup()
        await t.chief('crew_set_up', SORTED)
        const rows = Object.fromEntries((await t.card())?.rows.map(row => [row.label, row.value]) ?? [])
        expect(rows['Core Crew']).toBe('Core Crew · Barbershops')
        expect(rows['Its Crew Members']).toBe('Grace, in Front Desk: Booking desk assistant\nStella, in Office: Reviews manager')
        t.pass(60_000)
        expect(await t.approve()).toEqual({ state: 'done', text: 'Made: the Dept. Office, Core Crew · Barbershops, Nora.' })
        expect(moves(t).map(call => [call.path.split('/').pop(), call.body])).toEqual([['new-1', { spaceId: 'b3' }]])
        expect(t.hub.state.agents.map(agent => [agent.name, agent.space_id])).toEqual([['Chief', 'b1'], ['Grace', 'b2'], ['Stella', 'b3'], ['Nora', 'b3']])
    })

    it('says who did not move, and goes on', async () => {
        const t = setup({ refuseWrite: { status: 422 } })
        await t.chief('crew_set_up', SORTED)
        t.pass(60_000)
        expect(await t.approve()).toEqual({ state: 'done', text: 'Made: the Dept. Office, Core Crew · Barbershops, Nora. Not moved, so still in Front Desk: Stella.' })
    })

    it('never calls a move without a clear answer not moved', async () => {
        const t = setup({ refuseWrite: { status: 502 } })
        await t.chief('crew_set_up', SORTED)
        t.pass(60_000)
        const { text } = await t.approve()
        expect(text).toContain('No clear answer on moving Stella')
        expect(text).not.toContain('Not moved')
    })

    it('leaves one that arrived switched off where it is, and says why', async () => {
        const t = setup()
        t.hub.state.off.push('new-1')
        await t.chief('crew_set_up', SORTED)
        t.pass(60_000)
        expect((await t.approve()).text).toContain('In Front Desk for now, because one that is switched off cannot move: Stella.')
        expect(moves(t)).toEqual([])
    })

    it('moves nobody of a Core Crew that was here already', async () => {
        const t = setup({ install: 'already' })
        await t.chief('crew_set_up', SORTED)
        t.pass(60_000)
        await t.approve()
        expect(moves(t)).toEqual([])
    })

    it('does not move one that was never made', async () => {
        const t = setup({ installMisses: true })
        await t.chief('crew_set_up', SORTED)
        t.pass(60_000)
        expect((await t.approve()).text).toContain('Not made: Stella.')
        expect(moves(t)).toEqual([])
    })

    it('refuses a place where one of that name works already', async () => {
        const t = setup({ agents: [{ id: 'chief', name: 'Chief', space_id: 'b1' }, { id: 'x', name: 'Stella', space_id: 'b2' }] })
        const asked = { coreCrew: { templateId: 't-barber', dept: 'Crew HQ', places: [{ member: 'Stella', dept: 'Front Desk' }] } }
        expect((await t.chief('crew_set_up', asked)).text).toContain('Front Desk already has a Crew Member called Stella')
    })

    it('makes a Wing for each of the five of a Home Crew on one card', async () => {
        const t = setup()
        expect((await t.chief('crew_set_up', { newDepts: ['Kitchen', 'Money', 'Calendar', 'Shopping', 'Entertainment'] })).error).toBeFalsy()
    })

    it.each([
        ['one thing alone', { newDepts: ['Office'] }],
        ['nothing', {}],
        ['a Dept. that is there', { ...BARBER, newDepts: ['front desk'] }],
        ['the same Dept. twice', { ...BARBER, newDepts: ['The Chair', 'the chair'] }],
        ['a Dept. nobody has', { members: [member('Nora', 'Attic')] }],
        ['a template that is not ours', { coreCrew: { templateId: 't-internal', dept: 'Front Desk' } }],
        ['a name the Core Crew brings', { ...BARBER, members: [member('Grace', 'The Chair')] }],
        ['a place for nobody of the Core Crew', { coreCrew: { ...SORTED.coreCrew, dept: 'Front Desk', places: [{ member: 'Zed', dept: 'Crew HQ' }] } }],
        ['a place in no Dept.', { coreCrew: { ...SORTED.coreCrew, places: [{ member: 'Stella', dept: 'Attic' }] } }],
        ['two places for one', { coreCrew: { ...SORTED.coreCrew, places: [{ member: 'Stella', dept: 'Crew HQ' }, { member: 'stella', dept: 'Front Desk' }] } }],
        ['a name the Core Crew brings to that Dept.', { ...SORTED, members: [member('Stella', 'Office')] }],
        ['two of one name', { members: [member('Nora'), member('nora')] }],
        ['a second Chief', { members: [member('Chief')] }],
        ['too many Depts.', { newDepts: ['A', 'B', 'C', 'D', 'E', 'F'] }],
        ['too many', { members: ['A', 'B', 'C', 'D', 'E'].map(name => member(name)) }],
        ['a field of its own', { members: [{ ...member('Nora'), tools: {} }] }],
        ['cubes of its own', { members: [member('Nora')], cubes: [{ id: 'x', name: 'x' }] }],
        ['hidden text', { members: [{ ...member('Nora'), instructions: `${RULES}\u200b` }] }],
    ])('refuses %s, with no card', async (_, asked) => {
        const t = setup()
        expect((await t.chief('crew_set_up', asked)).error).toBe(true)
        expect(await t.card()).toBeUndefined()
        expect(t.writes()).toEqual([])
    })

    it('refuses new Crew Members where the workspace switched them off', async () => {
        expect((await setup({ createSwitchedOff: true }).chief('crew_set_up', BARBER)).error).toBe(true)
    })

    it.each([
        ['refused', 'failed', 'Your workspace refused Nora.'],
        ['lost', 'unknown', 'No clear answer for Nora'],
    ] as const)('stops at one that is %s and says what was made and what was not', async (how, state, said) => {
        const t = setup({ createFails: { Nora: how } })
        await t.chief('crew_set_up', BARBER)
        t.pass(60_000)
        const answer = await t.approve()
        expect(answer.state).toBe(state)
        expect(answer.text).toContain('Made: the Dept. The Chair, Core Crew · Barbershops.')
        expect(answer.text).toContain(said)
        expect(answer.text).toContain('Not started: Otto.')
        expect((await t.chief('crew_requests', {})).text).toContain(said)
    })

    it("reads the hub's answer in the hub's own words", () => {
        expect(readFileSync(new URL('../../ui/app/api/_services/mcp-account/boxes.ts', import.meta.url), 'utf8')).toContain('return { boxes: boxes.map(box => ({ spaceId: box.boxId, name: box.name })), ...(failed ? { failed } : {}) }')
    })

    it('says which Dept. was not made, though the hub answered well', async () => {
        const t = setup({ deptFails: ['Office'] })
        await t.chief('crew_set_up', { ...BARBER, newDepts: ['The Chair', 'Office'] })
        t.pass(60_000)
        const { state, text } = await t.approve()
        expect(state).toBe('failed')
        expect(text).toBe('Made: the Dept. The Chair. Your workspace refused the Dept. Office. Not started: Core Crew · Barbershops, Nora, Otto.')
    })

    it('says who of the Core Crew is missing, and goes on', async () => {
        const t = setup({ installMisses: true })
        await t.chief('crew_set_up', BARBER)
        t.pass(60_000)
        const { state, text } = await t.approve()
        expect(state).toBe('done')
        expect(text).toContain('Nora, Otto. Not made: Stella.')
    })

    it('says who of the Core Crew is switched off', async () => {
        const t = setup()
        t.hub.state.off.push('new-0')
        await t.chief('crew_set_up', BARBER)
        t.pass(60_000)
        expect((await t.approve()).text).toContain('no free Crew Member slot: Grace.')
    })

    it('refuses a Core Crew that is here already, and never calls it made', async () => {
        const t = setup({ install: 'already' })
        await t.chief('crew_set_up', BARBER)
        t.pass(60_000)
        expect((await t.approve()).text).toBe('Made: the Dept. The Chair, Nora, Otto. Core Crew · Barbershops was in this workspace already, so it was not added to The Chair.')
        const again = { coreCrew: { templateId: 't-barber', dept: 'Front Desk' }, members: [member('Ivy')] }
        expect((await t.chief('crew_set_up', again)).text).toContain('is in this workspace already')
    })

    it('starts nothing new once the apps would stop waiting', async () => {
        const t = setup({ onCreate: () => void vi.setSystemTime(Date.now() + SETUP_START_MS + 1) })
        await t.chief('crew_set_up', BARBER)
        t.pass(60_000)
        const { state, text } = await t.approve()
        expect(state).toBe('failed')
        expect(text).toContain('was not started: Otto')
    })

    it('says who has no free slot', async () => {
        const t = setup({ create: 'noSlot' })
        await t.chief('crew_set_up', BARBER)
        t.pass(60_000)
        expect((await t.approve()).text).toContain('no free Crew Member slot: Nora, Otto')
    })

    it('does nothing when the workspace changed since', async () => {
        const t = setup()
        await t.chief('crew_set_up', BARBER)
        t.hub.state.boxes.push({ id: 'b9', name: 'The Chair', coworkerCount: 0 })
        t.pass(60_000)
        expect((await t.approve()).state).toBe('failed')
        expect(t.writes()).toEqual([])
    })

    it('is only where the crew tools are on, also at the tap', async () => {
        const env = { ...ENV, CHIEF_CREW_ROLLOUT: '' }
        expect((await setup({}, env).chief('crew_set_up', BARBER)).error).toBe(true)
        expect((await setup({}, { ...ENV, CHIEF_NEXT_ROLLOUT: '' }).chief('crew_set_up', BARBER)).error).toBe(false)
        const t = setup()
        await t.chief('crew_set_up', BARBER)
        t.pass(60_000)
        expect((await t.approve(env)).error.code).toBe('servicePaused')
        expect(t.writes()).toEqual([])
    })
})

describe('settings links', () => {
    it('gives a link and the steps, and the link is a page with them', async () => {
        const t = setup()
        expect((await t.chief('crew_open_settings', { screen: 'members' })).data).toEqual({ link: 'https://service.test/open/members', steps: "In the Crew Cubed desktop app, click your workspace's name at the top left, then Settings, then Members." })
        expect((await t.chief('crew_open_settings', { screen: 'profile' })).data).toMatchObject({ steps: 'In the Crew Cubed desktop app, click your name at the bottom left, then Profile.' })
        expect((await t.chief('crew_open_settings', { screen: 'billing' })).error).toBe(true)
        for (const path of ['/open/members', '/api/v1?path=open/members']) {
            const res = await handle(new Request(`https://service.test${path}`), ENV, t.hub.send)
            expect(res.status).toBe(200)
            expect(await res.text()).toContain('then Members.')
        }
    })

    it('says no forbidden word, and knows no other screen', async () => {
        for (const screen of SETTINGS_SCREENS) {
            const html = await (await handle(new Request(`https://service.test/open/${screen}`), ENV)).text()
            expect(forbiddenIn(html.replace(/<[^>]+>/g, ' ')), screen).toEqual([])
        }
        expect((await handle(new Request('https://service.test/open/nowhere'), ENV)).status).toBe(404)
    })
})

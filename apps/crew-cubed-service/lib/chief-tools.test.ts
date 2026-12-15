import { describe, expect, it, vi } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { paceOf, PACE_TEXTS, type PaceInput } from '../chief/pace.js'
import { CHIEF_TEXTS, ChiefRefusal } from './chief-errors.js'
import { CHIEF_TOOLS, runTool, toolList, type ChiefContext } from './chief-tools.js'
import { APP_OPERATIONS, CHIEF_OPERATIONS, chiefClient, switchOffCoworker } from './hub.js'
import { activeWorkspace } from './identity.js'
import { installMarkers, upstash } from './redis.js'
import { fakeHub, HUB, KV, type FakeHubOptions } from './test-hub.js'

// Every sentence the tests made Chief read, checked for forbidden words at the end.
const spoken: string[] = []

async function setup(options: FakeHubOptions = {}) {
    const hub = fakeHub(options)
    const config = { origin: HUB, orgKey: 'rko_chief', fetch: hub.send }
    const org = chiefClient(config)
    const reserve = vi.fn(async (_calls: number) => {})
    const ctx: ChiefContext = {
        org,
        workspaceId: 7,
        workspace: await activeWorkspace(org, 7),
        switchOff: id => switchOffCoworker(config, 7, id),
        markers: installMarkers(upstash({ url: KV, token: 't', fetch: hub.send })),
        reserve,
        sleep: async () => {},
    }
    const call = async (name: string, args?: unknown) => {
        try {
            const answer = await runTool(ctx, name, args)
            spoken.push(answer.text.split('\n')[0] as string)
            return answer
        } catch (err) {
            spoken.push((err as Error).message)
            throw err
        }
    }
    return { hub, ctx, reserve, call }
}

const switchOffs = (hub: ReturnType<typeof fakeHub>) => hub.calls.filter(call => call.method === 'PATCH' && call.path.includes('/coworkers/'))

describe("Chief's hub client", () => {
    it('reaches exactly the operations Chief needs, with his own key', async () => {
        expect([...CHIEF_OPERATIONS].sort()).toEqual(['createBoxes', 'getUsage', 'getWorkspace', 'getWorkspaceAccess', 'installTemplates', 'listBoxes', 'listCoworkers', 'listTemplates', 'renameBox'])
        const { hub, ctx } = await setup()
        await expect((ctx.org as (op: string) => Promise<unknown>)('updateCoworker')).rejects.toThrow('Operation not allowed: updateCoworker')
        await expect((ctx.org as (op: string) => Promise<unknown>)('deleteBox')).rejects.toThrow('Operation not allowed')
        expect(hub.calls.every(call => call.auth === 'Bearer rko_chief')).toBe(true)
        expect(APP_OPERATIONS).toContain('updateCoworker')
    })

    it('switches a Crew Member off with a body that says only that', async () => {
        const { hub } = await setup()
        await switchOffCoworker({ origin: HUB, orgKey: 'rko_chief', fetch: hub.send }, 7, 'c9')
        expect(switchOffs(hub)).toEqual([expect.objectContaining({ path: '/api/organization/v1/workspaces/7/coworkers/c9', body: { active: false } })])
    })
})

describe('crew_install_template', () => {
    it('adds a Core Crew to the Dept. and switches every new member off', async () => {
        const { hub, call, reserve } = await setup()
        const answer = await call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })
        expect(answer.data).toEqual({ templateId: 't-barber', deptId: 'b2', added: ['new-0', 'new-1'], stillOn: [] })
        expect(answer.text).toContain('Added Core Crew · Barbershops to the Dept. Front Desk: Grace, Stella.')
        expect(answer.text).toContain('They are switched off.')
        expect(hub.calls.find(c => c.path.endsWith('/workspaces/7/templates'))?.body).toEqual({ templates: [{ id: 't-barber', box: 'Front Desk' }] })
        expect(switchOffs(hub).map(c => c.body)).toEqual([{ active: false }, { active: false }])
        expect(hub.kv.size).toBe(0)
        // Every switch-off is reserved before the install: 2 reads, then 2 + 3 per member.
        expect(reserve.mock.calls.map(([n]) => n)).toEqual([2, 8])
    })

    it('stops before any change when the budget is out', async () => {
        const { hub, ctx } = await setup()
        ctx.reserve = vi.fn(async (calls: number) => {
            if (calls > 2) throw new ChiefRefusal('limited')
        })
        await expect(runTool(ctx, 'crew_install_template', { templateId: 't-barber', deptId: 'b2' })).rejects.toMatchObject({ code: 'limited' })
        expect(hub.calls.some(c => c.path.endsWith('/templates') && c.method === 'POST')).toBe(false)
    })

    it('tries a failing switch-off three times, then names who is still on', async () => {
        const twice = await setup({ switchOffFailures: 2 })
        expect((await twice.call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })).data).toMatchObject({ stillOn: [] })
        expect(switchOffs(twice.hub)).toHaveLength(6)

        const never = await setup({ switchOffFailures: Infinity })
        const answer = await never.call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })
        expect(answer.data).toMatchObject({ stillOn: ['new-0', 'new-1'] })
        expect(answer.text).toContain('Still switched on: Grace, Stella.')
        expect(answer.text).not.toContain('They are switched off')
        expect(never.hub.kv.size).toBe(1)
    })

    it('leaves a template the app installed alone', async () => {
        const { hub, call } = await setup({ install: 'already' })
        const answer = await call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })
        expect(answer.text).toContain('already in this workspace')
        expect(switchOffs(hub)).toHaveLength(0)
        expect(hub.kv.size).toBe(0)
    })

    it('finishes a half-done install on the next call', async () => {
        const first = await setup({ install: 'error' })
        await expect(first.call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })).rejects.toMatchObject({ code: 'installPending' })
        expect(switchOffs(first.hub)).toHaveLength(0)
        expect([...first.hub.kv.keys()]).toEqual(['chiefinstall:v1:7:t-barber'])

        // The hub made the members; asked again, it answers alreadyInstalled, and the marker says they are Chief's.
        const again = await setup({ install: 'already' })
        for (const [key, value] of first.hub.kv) again.hub.kv.set(key, value)
        const answer = await again.call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })
        expect(switchOffs(again.hub)).toHaveLength(2)
        expect(answer.text).toContain('They are switched off.')
        expect(again.hub.kv.size).toBe(0)
    })

    it('keeps the marker after a timeout, and finishes on the next call', async () => {
        const { hub, call } = await setup({ install: 'timeout' })
        await expect(call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })).rejects.toMatchObject({ code: 'installPending' })
        expect([...hub.kv.keys()]).toEqual(['chiefinstall:v1:7:t-barber'])
    })

    it('forgets the marker when the hub refused, so a later install from the app stays on', async () => {
        const refused = await setup({ install: 'refused' })
        await expect(refused.call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })).rejects.toMatchObject({ code: 'refused' })
        expect(refused.hub.kv.size).toBe(0)

        const fromApp = await setup({ install: 'already' })
        await fromApp.call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })
        expect(switchOffs(fromApp.hub)).toHaveLength(0)
    })

    it('says busy, and forgets the marker, when the hub is rate limited', async () => {
        const { hub, call } = await setup({ install: 'busy' })
        await expect(call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })).rejects.toMatchObject({ code: 'busy', message: CHIEF_TEXTS.busy })
        expect(hub.kv.size).toBe(0)
    })

    it('refuses templates outside the Core Crew and Depts. that are gone', async () => {
        const { call } = await setup()
        await expect(call('crew_install_template', { templateId: 't-internal', deptId: 'b2' })).rejects.toMatchObject({ message: 'That template is not in the Crew Cubed library.' })
        await expect(call('crew_install_template', { templateId: 't-barber', deptId: 'b9' })).rejects.toMatchObject({ message: 'This Dept. no longer exists.' })
        await expect(call('crew_install_template', { templateId: 't-barber' })).rejects.toMatchObject({ code: 'badInput' })
    })
})

describe('the other tools', () => {
    it('lists Core Crews, and the ones for a trade first', async () => {
        const { call } = await setup()
        expect((await call('crew_list_templates', {})).data).toEqual({ templates: [{ id: 't-barber', name: 'Core Crew · Barbershops' }] })
        expect((await call('crew_list_templates', { trade: 'I run a barbershop' })).data).toEqual({ templates: [{ id: 't-barber', name: 'Core Crew · Barbershops', description: 'Core Crew · Barbershops team', crewMembers: [{ name: 'Grace', role: 'Booking desk assistant' }, { name: 'Stella', role: 'Reviews manager' }] }] })
        expect((await call('crew_list_templates', { trade: 'I sell rockets' })).data).toEqual({ templates: [] })
    })

    it('lists, adds and renames Depts., refusing names already taken', async () => {
        const { call } = await setup()
        expect((await call('crew_list_depts')).data).toEqual({ depts: [{ id: 'b1', name: 'Crew HQ', crewMembers: 1 }, { id: 'b2', name: 'Front Desk', crewMembers: 0 }] })
        expect((await call('crew_create_dept', { name: 'Sales' })).data).toEqual({ id: 'b3', name: 'Sales' })
        await expect(call('crew_create_dept', { name: ' sales ' })).rejects.toMatchObject({ message: 'A Dept. called sales already exists.' })
        expect((await call('crew_rename_dept', { deptId: 'b3', name: 'Growth' })).data).toEqual({ id: 'b3', name: 'Growth' })
        await expect(call('crew_rename_dept', { deptId: 'b3', name: 'Front Desk' })).rejects.toMatchObject({ message: 'A Dept. called Front Desk already exists.' })
    })

    it('shows the crew without Chief, souls, handles or looks', async () => {
        const { call } = await setup({ agents: [{ id: 'chief', name: 'Chief', status: 'idle', space_id: 'b1' }, { id: 'a1', name: 'Grace', description: 'x'.repeat(500), status: 'strange', space_id: 'b2', soul: 'secret', handle: 'grace' }] })
        const { data } = await call('crew_status', { topic: 'crew' })
        expect(data).toEqual({ crewMembers: [{ name: 'Grace', dept: 'Front Desk', state: 'offline', description: 'x'.repeat(200) }] })
        expect((await call('crew_status', { topic: 'depts' })).data).toEqual({ depts: [{ name: 'Crew HQ', crewMembers: 1, empty: false }, { name: 'Front Desk', crewMembers: 0, empty: true }] })
    })

    it('gives the pace as one word and never a number', async () => {
        const fast = await setup({ leftMicros: 10_000_000, spentPerDayMicros: 1_000_000 })
        const answer = await fast.call('crew_status', { topic: 'pace' })
        expect(answer.data).toEqual({ pace: 'fastPace' })
        expect(answer.text).not.toMatch(/\d|\$/)
        expect((await (await setup({ usageFeature: false })).call('crew_status', { topic: 'pace' })).data).toEqual({ pace: 'notShown' })
        expect((await (await setup({ creditGiven: false })).call('crew_status', { topic: 'pace' })).data).toEqual({ pace: 'notShown' })
    })

    it('refuses unknown tools and bad input in words', async () => {
        const { call } = await setup()
        await expect(call('crew_delete_everything')).rejects.toMatchObject({ code: 'unknownTool' })
        await expect(call('crew_status', { topic: 'money' })).rejects.toMatchObject({ code: 'badInput' })
    })
})

describe('pace', () => {
    const base: PaceInput = { usageShown: true, creditGiven: true, leftMicros: 30_000_000, spentPerDayMicros: 1_000_000 }
    it.each([
        [{}, 'onPace'],
        [{ spentPerDayMicros: 0 }, 'onPace'],
        [{ leftMicros: 13_999_999 }, 'fastPace'],
        [{ leftMicros: 13_000_000 }, 'fastPace'],
        [{ leftMicros: 14_000_000 }, 'onPace'],
        [{ leftMicros: 6_999_999 }, 'runsOutSoon'],
        [{ leftMicros: 7_000_000 }, 'fastPace'],
        [{ leftMicros: 0, spentPerDayMicros: 0 }, 'runsOutSoon'],
        [{ usageShown: false }, 'notShown'],
        [{ creditGiven: false, leftMicros: 0 }, 'notShown'],
    ] as [Partial<PaceInput>, string][])('%o is %s', (patch, pace) => {
        expect(paceOf({ ...base, ...patch })).toBe(pace)
    })
})

describe('what Chief reads', () => {
    it('said no forbidden word in any answer or refusal above', () => {
        expect(spoken.length).toBeGreaterThan(20)
        for (const text of spoken) expect(forbiddenIn(text), text).toEqual([])
    })

    it('says no forbidden word in descriptions, refusals or pace answers', () => {
        const texts = [...toolList().flatMap(tool => [tool.description, JSON.stringify(tool.inputSchema)]), ...Object.values(CHIEF_TEXTS), ...Object.values(PACE_TEXTS)]
        for (const text of texts) expect(forbiddenIn(text), text).toEqual([])
    })

    it('lists six tools, each input as JSON Schema', () => {
        expect(CHIEF_TOOLS.map(tool => tool.name)).toEqual(['crew_list_templates', 'crew_install_template', 'crew_list_depts', 'crew_create_dept', 'crew_rename_dept', 'crew_status'])
        for (const tool of toolList()) expect(tool.inputSchema).toMatchObject({ type: 'object' })
    })
})

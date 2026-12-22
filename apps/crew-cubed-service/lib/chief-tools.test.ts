import { describe, expect, it, vi } from 'vitest'

import { CHIEF_DESCRIPTION } from '@rerun/contracts'
import { forbiddenIn } from '../chief/words.js'
import { paceOf, PACE_TEXTS, type PaceInput } from '../chief/pace.js'
import { CHIEF_TEXTS, ChiefRefusal } from './chief-errors.js'
import { CHIEF_TOOLS, runTool, toolList, type ChiefContext } from './chief-tools.js'
import { APP_OPERATIONS, CHIEF_OPERATIONS, chiefClient } from './hub.js'
import { activeWorkspace } from './identity.js'
import { fakeHub, HUB, type FakeHubOptions } from './test-hub.js'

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
        reserve,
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

describe("Chief's hub client", () => {
    it('reaches exactly the operations Chief needs, with his own key', async () => {
        expect([...CHIEF_OPERATIONS].sort()).toEqual(['createBoxes', 'createCoworker', 'getUsage', 'getWorkspace', 'getWorkspaceAccess', 'installTemplates', 'listBoxes', 'listCoworkerImages', 'listCoworkers', 'listTemplates', 'renameBox', 'runWorkspaceTool'])
        const { hub, ctx } = await setup()
        await expect((ctx.org as (op: string) => Promise<unknown>)('updateCoworker')).rejects.toThrow('Operation not allowed: updateCoworker')
        await expect((ctx.org as (op: string) => Promise<unknown>)('deleteBox')).rejects.toThrow('Operation not allowed')
        expect(hub.calls.every(call => call.auth === 'Bearer rko_chief')).toBe(true)
        expect(APP_OPERATIONS).toContain('updateCoworker')
    })

    it("reaches one of the hub's workspace tools, the list of apps, and no other", async () => {
        const { hub, ctx } = await setup()
        for (const tool of ['answer_card', 'list_pending_cards', 'read_conversation', 'db_execute', 'create_agent_share', 'add_vault_entry', 'update_agent', undefined])
            await expect(ctx.org('runWorkspaceTool', { params: { workspaceId: 7, ...(tool ? { tool } : {}) }, body: {} })).rejects.toThrow('Workspace tool not allowed')
        expect(hub.calls.some(call => call.path.includes('/tools/'))).toBe(false)
    })
})

const member = { deptId: 'b2', name: 'Nora', description: 'Answers the phone', instructions: 'You are Nora. You answer the phone for the shop and never give a price.', confirmed: true }
const made = (hub: ReturnType<typeof fakeHub>) => hub.calls.filter(call => call.method === 'POST' && call.path.endsWith('/coworkers'))

describe('crew_create_member', () => {
    it('builds the Crew Member in the Dept. named, with these four fields and nothing else', async () => {
        const { hub, call, reserve } = await setup()
        const answer = await call('crew_create_member', member)
        expect(answer.text).toContain('Nora is now in the Dept. Front Desk, switched on.')
        expect(made(hub).map(c => c.body)).toEqual([{ name: 'Nora', description: 'Answers the phone', soul: member.instructions, spaceId: 'b2' }])
        expect(reserve.mock.calls.map(([n]) => n)).toEqual([4, 1])
    })

    it('gives it a cube: its namesake, else one nobody here wears, never Chief\'s, and does without when the library is down', async () => {
        const pictures = [{ id: 'p-chief', name: 'Chief' }, { id: 'p-indigo', name: 'Indigo mist' }, { id: 'p-leo', name: 'Leo' }, { id: 'p-grace', name: 'Grace' }]
        const agents = [{ id: 'l', name: 'Max', space_id: 'b1', look: { image: { id: 'p-leo', url: 'u' } } }]
        const pictureOf = async (name: string, options: FakeHubOptions) => {
            const { hub, call } = await setup(options)
            const answer = await call('crew_create_member', { ...member, name })
            expect(answer.text).not.toContain('made')
            return (made(hub)[0]?.body as { imageId?: string }).imageId
        }
        expect(await pictureOf('leo', { pictures, agents })).toBe('p-leo')
        expect(await pictureOf('Nora', { pictures, agents })).toBe('p-grace')
        expect(await pictureOf('Nora', { pictures: pictures.slice(0, 3), agents })).toBe('p-leo')
        expect(await pictureOf('Nora', { pictures: pictures.slice(0, 2) })).toBeUndefined()
        expect(await pictureOf('Nora', { pictures: 'down' })).toBeUndefined()
    })

    it('says when the plan had no free slot', async () => {
        const { call } = await setup({ create: 'noSlot' })
        expect((await call('crew_create_member', member)).text).toContain('switched off, because the plan has no free Crew Member slot')
    })

    it.each([
        ['no yes', { ...member, confirmed: false }],
        ['a field that would give it more', { ...member, tools: { createAgent: true } }],
        ['a setup script', { ...member, setup: { required: true, prompt: 'x' } }],
        ['no real instructions', { ...member, instructions: 'Help.' }],
    ])('refuses %s', async (_, input) => {
        const { hub, call } = await setup()
        await expect(call('crew_create_member', input)).rejects.toMatchObject({ code: 'badInput' })
        expect(made(hub)).toEqual([])
    })

    it('refuses a second Chief, by name or by description, a twin, a Dept. that is gone and a workspace that switched it off', async () => {
        const { hub, call } = await setup({ agents: [{ id: 'n', name: 'Nora', space_id: 'b2' }] })
        await expect(call('crew_create_member', { ...member, name: ' chief ' })).rejects.toThrow('There is one Chief')
        await expect(call('crew_create_member', { ...member, name: 'Max', description: CHIEF_DESCRIPTION })).rejects.toThrow('There is one Chief')
        await expect(call('crew_create_member', { ...member, name: 'nora' })).rejects.toThrow('already has a Crew Member called Nora')
        await expect(call('crew_create_member', { ...member, deptId: 'gone' })).rejects.toThrow('no longer exists')
        expect(made(hub)).toEqual([])
        const off = await setup({ createSwitchedOff: true })
        await expect(off.call('crew_create_member', member)).rejects.toThrow('switched off for this workspace')
        expect(made(off.hub)).toEqual([])
    })

    it('says it may still be coming after a timeout, and that nothing was made after a refusal', async () => {
        await expect((await setup({ create: 'timeout' })).call('crew_create_member', member)).rejects.toMatchObject({ code: 'createPending' })
        await expect((await setup({ create: 'refused' })).call('crew_create_member', member)).rejects.toMatchObject({ code: 'failed' })
    })
})

describe('crew_list_apps', () => {
    it('counts accounts by app and state, and shows no account, holder, typed name or secret', async () => {
        const { call } = await setup({
            paidAccounts: [{ slug: 'whatsapp', status: 'connected' }, { slug: 'whatsapp', status: 'needs_reconnect' }, { slug: 'slack', status: 'paused' }],
            vault: [
                { id: 'v1', kind: 'service', slug: 'gmail', name: "Ana's private mail", account: 'ana@shop.test', status: 'active', coworkers: [{ id: 'n', name: 'Nora' }] },
                { id: 'v2', kind: 'service', slug: 'gmail', name: 'Gmail', status: 'needs_auth' },
                { id: 'v3', kind: 'service', slug: 'ahrefs', name: 'Ahrefs', status: 'needs_config' },
                { id: 'v4', kind: 'secret', name: 'BANK_PIN', status: 'active' },
                { id: 'v5', kind: 'mcp', name: 'Private server', status: 'active' },
            ],
        })
        const answer = await call('crew_list_apps')
        expect(answer.data).toEqual({
            apps: [
                { app: 'ahrefs', working: 0, needsSignIn: 0, needsKey: 1, paused: 0 },
                { app: 'gmail', working: 1, needsSignIn: 1, needsKey: 0, paused: 0 },
                { app: 'slack', working: 0, needsSignIn: 0, needsKey: 0, paused: 1 },
                { app: 'whatsapp', working: 1, needsSignIn: 1, needsKey: 0, paused: 0 },
            ],
        })
        expect(answer.text).not.toMatch(/ana|nora|bank|private/i)
    })

    it('says so when the workspace keeps no shared apps', async () => {
        await expect((await setup({ vaultMissing: true })).call('crew_list_apps')).rejects.toThrow('no shared apps yet')
    })
})

const writes = (hub: ReturnType<typeof fakeHub>) => hub.calls.filter(call => call.method === 'PATCH' && call.path.includes('/coworkers/'))
const ok = { templateId: 't-barber', deptId: 'b2', confirmed: true }

describe('crew_install_template', () => {
    it('adds a Core Crew to the Dept. and leaves its members switched on', async () => {
        const { hub, call, reserve } = await setup()
        const answer = await call('crew_install_template', ok)
        expect(answer.data).toEqual({ templateId: 't-barber', deptId: 'b2', added: ['new-0', 'new-1'] })
        expect(answer.text).toContain('Added Core Crew · Barbershops to the Dept. Front Desk: Grace, Stella. They start switched on while the plan has a free Crew Member slot for each.')
        expect(hub.calls.find(c => c.path.endsWith('/workspaces/7/templates'))?.body).toEqual({ templates: [{ id: 't-barber', box: 'Front Desk' }] })
        expect(writes(hub)).toHaveLength(0)
        expect(hub.kv.size).toBe(0)
        expect(reserve.mock.calls.map(([n]) => n)).toEqual([2, 2])
    })

    it('refuses to install without the yes to the confirm card', async () => {
        const { hub, call } = await setup()
        await expect(call('crew_install_template', { templateId: 't-barber', deptId: 'b2' })).rejects.toMatchObject({ code: 'badInput' })
        await expect(call('crew_install_template', { ...ok, confirmed: false })).rejects.toMatchObject({ code: 'badInput' })
        expect(hub.calls.some(c => c.path.endsWith('/templates') && c.method === 'POST')).toBe(false)
    })

    it('stops before any change when the budget is out', async () => {
        const { hub, ctx } = await setup()
        let reserved = 0
        ctx.reserve = vi.fn(async () => {
            if (++reserved > 1) throw new ChiefRefusal('limited')
        })
        await expect(runTool(ctx, 'crew_install_template', ok)).rejects.toMatchObject({ code: 'limited' })
        expect(hub.calls.some(c => c.path.endsWith('/templates') && c.method === 'POST')).toBe(false)
    })

    it('changes nothing for a Core Crew already in the workspace', async () => {
        const { hub, call } = await setup({ install: 'already' })
        const answer = await call('crew_install_template', ok)
        expect(answer.text).toContain('already in this workspace')
        expect(writes(hub)).toHaveLength(0)
    })

    it('says the install may still be finishing after a timeout or a hub error', async () => {
        for (const install of ['timeout', 'error'] as const) {
            const { call } = await setup({ install })
            await expect(call('crew_install_template', ok)).rejects.toMatchObject({ code: 'installPending', message: CHIEF_TEXTS.installPending })
        }
    })

    it('says busy when the hub is rate limited, and refused when it refused', async () => {
        await expect((await setup({ install: 'busy' })).call('crew_install_template', ok)).rejects.toMatchObject({ code: 'busy', message: CHIEF_TEXTS.busy })
        await expect((await setup({ install: 'refused' })).call('crew_install_template', ok)).rejects.toMatchObject({ code: 'refused' })
    })

    it('refuses templates outside the Core Crew and Depts. that are gone', async () => {
        const { call } = await setup()
        await expect(call('crew_install_template', { ...ok, templateId: 't-internal' })).rejects.toMatchObject({ message: 'That template is not in the Crew Cubed library.' })
        await expect(call('crew_install_template', { ...ok, deptId: 'b9' })).rejects.toMatchObject({ message: 'This Dept. no longer exists.' })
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

    it('lists eight tools, each input as JSON Schema', () => {
        expect(CHIEF_TOOLS.map(tool => tool.name)).toEqual(['crew_list_templates', 'crew_install_template', 'crew_list_depts', 'crew_create_dept', 'crew_rename_dept', 'crew_create_member', 'crew_list_apps', 'crew_status'])
        for (const tool of toolList()) expect(tool.inputSchema).toMatchObject({ type: 'object' })
    })
})

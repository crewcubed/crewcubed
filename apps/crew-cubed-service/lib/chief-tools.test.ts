import { describe, expect, it, vi } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { paceOf, PACE_TEXTS, type PaceInput } from '../chief/pace.js'
import { CHIEF_TEXTS } from './chief-errors.js'
import { OUTCOME_TEXTS, WAITING_PERSONAL } from './chief-requests.js'
import { CHIEF_TOOLS, runTool, toolList, type ChiefContext } from './chief-tools.js'
import { APP_OPERATIONS, APPROVED_OPERATIONS, CHIEF_OPERATIONS, chiefClient } from './hub.js'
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
        ask: async kind => ({ title: kind, state: 'waiting', text: OUTCOME_TEXTS.waiting }),
        outcomes: async () => [],
        serviceOrigin: 'https://service.test',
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
        expect([...CHIEF_OPERATIONS].sort()).toEqual(['getCoworker', 'getUsage', 'getWorkspace', 'getWorkspaceAccess', 'listBoxes', 'listCoworkerImages', 'listCoworkers', 'listTemplates', 'runWorkspaceTool'])
        const { hub, ctx } = await setup()
        for (const write of [...APPROVED_OPERATIONS.filter(operation => operation !== 'runWorkspaceTool'), 'updateCoworker', 'deleteBox', 'deleteCoworker']) await expect((ctx.org as (op: string) => Promise<unknown>)(write)).rejects.toThrow(`Operation not allowed: ${write}`)
        expect(hub.calls.every(call => call.auth === 'Bearer rko_chief')).toBe(true)
        expect(APP_OPERATIONS).toContain('updateCoworker')
    })

    it("reaches three of the hub's workspace tools, lists all, and no other", async () => {
        const { hub, ctx } = await setup()
        for (const tool of ['answer_card', 'list_pending_cards', 'read_conversation', 'db_execute', 'create_agent_share', 'add_vault_entry', 'update_agent', 'attach_vault_entry', 'upsert_schedule', 'set_default_model', undefined])
            await expect(ctx.org('runWorkspaceTool', { params: { workspaceId: 7, ...(tool ? { tool } : {}) }, body: {} })).rejects.toThrow('Workspace tool not allowed')
        expect(hub.calls.some(call => call.path.includes('/tools/'))).toBe(false)
    })
})

describe('crew_who_can', () => {
    const agents = [
        { id: 'p', name: 'Penny', description: 'Keeps the bills.', status: 'idle', space_id: 'b1' },
        { id: 'r', name: 'Rosie', description: 'Plans dinners.', status: 'offline', space_id: 'b1' },
        { id: 'x', name: 'Xena', status: 'idle', space_id: 'b1' },
    ]
    const skills = {
        p: [{ name: 'Bill calendar', description: 'Puts every bill in one list. Use when they ask what is due.', body: 'SECRET STEPS' }, { name: 'gmail-usage', description: 'How to use Gmail.' }],
        r: [{ name: 'Week of dinners', description: 'Plans a week of dinners. Use when they ask.' }],
    }

    it('shows what each Crew Member can do, its skills by name with a line, and no steps', async () => {
        const { call, reserve } = await setup({ agents, skills })
        const { data, text } = await call('crew_who_can')
        const dept = (data as { crew: { dept: string }[] }).crew[0]!.dept
        expect(data).toEqual({
            crew: [
                { name: 'Penny', for: 'Keeps the bills.', dept, switchedOn: true, skills: [{ name: 'Bill calendar', does: 'Puts every bill in one list.' }] },
                { name: 'Rosie', for: 'Plans dinners.', dept, switchedOn: false, skills: [{ name: 'Week of dinners', does: 'Plans a week of dinners.' }] },
                { name: 'Xena', for: '', dept, switchedOn: true, skills: 'notRead' },
            ],
        })
        expect(text).not.toMatch(/SECRET|gmail-usage/)
        expect(reserve.mock.calls.map(([calls]) => calls)).toEqual([3, 3])
    })

    it('looks only at the ones named, and refuses a crew too large to read', async () => {
        expect(((await (await setup({ agents, skills })).call('crew_who_can', { crewMembers: ['rosie'] })).data as { crew: { name: string }[] }).crew.map(member => member.name)).toEqual(['Rosie'])
        const crowd = Array.from({ length: 31 }, (_, at) => ({ id: `a${at}`, name: `A${at}`, status: 'idle', space_id: 'b1' }))
        await expect((await setup({ agents: crowd })).call('crew_who_can')).rejects.toThrow('too large to read at once')
    })

    it('says who a home can add when nobody there has the skill', async () => {
        const { ctx } = await setup({ agents, skills, templates: [{ id: 't1', name: 'Home Crew · Bills & Money', coworkers: [{ name: 'Penny', role: 'Bills & Money' }] }, { id: 't2', name: 'Home Crew · Travel', coworkers: [{ name: 'Marco', role: 'Travel' }] }] })
        const { data } = await runTool({ ...ctx, personal: true }, 'crew_who_can', {})
        const { notHere } = data as { notHere: { templateId: string; crewMember: string; skills: { name: string }[] }[] }
        expect(notHere.map(one => [one.templateId, one.crewMember])).toEqual([['t2', 'Marco']])
        expect(notHere[0]!.skills.map(skill => skill.name)).toContain('Day by day')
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

describe('the other tools', () => {
    it('lists Core Crews, and the ones for a trade first', async () => {
        const { call } = await setup()
        expect((await call('crew_list_templates', {})).data).toEqual({ templates: [{ id: 't-barber', name: 'Core Crew · Barbershops' }] })
        expect((await call('crew_list_templates', { trade: 'I run a barbershop' })).data).toEqual({ templates: [{ id: 't-barber', name: 'Core Crew · Barbershops', description: 'Core Crew · Barbershops team', crewMembers: [{ name: 'Grace', role: 'Booking desk assistant' }, { name: 'Stella', role: 'Reviews manager' }] }] })
        expect((await call('crew_list_templates', { trade: 'I sell rockets' })).data).toEqual({ templates: [] })
    })

    it('shows the general Core Crew, with its jobs, when no trade fits or none was named', async () => {
        const { call } = await setup({ templates: [{ id: 't-plain', name: 'Core Crew', coworkers: [{ name: 'Leo', role: 'Keeps track of bills' }] }] })
        const general = { id: 't-plain', name: 'Core Crew', description: 'Core Crew team', crewMembers: [{ name: 'Leo', role: 'Keeps track of bills' }] }
        expect((await call('crew_list_templates', { trade: 'I sell rockets' })).data).toEqual({ templates: [], general })
        const all = await call('crew_list_templates', {})
        expect(all.data).toEqual({ templates: [{ id: 't-plain', name: 'Core Crew' }], general })
        expect(all.text).toContain('from its role here')
    })

    // docs/crew-cubed/crew-home-plan.md: Butler's workspace is offered the Home Crews, never a Core Crew by trade.
    it('lists the Home Crews in a Personal workspace, and the one named for a need first', async () => {
        const templates = [
            { id: 't-barber', name: 'Core Crew · Barbershops', coworkers: [{ name: 'Grace', role: 'Booking desk assistant' }] },
            { id: 't-travel', name: 'Home Crew · Travel', coworkers: [{ name: 'Jett', role: 'Plans the trip' }] },
            { id: 't-home', name: 'Home Crew', coworkers: [{ name: 'Holly', role: 'Keeps the family calendar' }] },
        ]
        const { ctx, call } = await setup({ templates })
        ctx.personal = true
        const general = { id: 't-home', name: 'Home Crew', description: 'Home Crew team', crewMembers: [{ name: 'Holly', role: 'Keeps the family calendar' }] }
        const all = await call('crew_list_templates', {})
        expect(all.data).toEqual({ templates: [{ id: 't-home', name: 'Home Crew', description: 'Home Crew team' }, { id: 't-travel', name: 'Home Crew · Travel', description: 'Home Crew · Travel team' }], general })
        expect(all.text).toContain('2 Home Crew templates.')
        expect((await call('crew_list_templates', { trade: 'help planning our travels' })).data).toEqual({ templates: [{ id: 't-travel', name: 'Home Crew · Travel', description: 'Home Crew · Travel team', crewMembers: [{ name: 'Jett', role: 'Plans the trip' }] }] })
        expect((await call('crew_list_templates', { trade: 'I run a barbershop' })).data).toMatchObject({ general })
        // And a Work workspace never sees them.
        ctx.personal = false
        expect((await call('crew_list_templates', {})).data).toEqual({ templates: [{ id: 't-barber', name: 'Core Crew · Barbershops' }] })
    })

    it('names the tools for Butler in the words of a home', () => {
        const home = JSON.stringify(toolList({ crew: true, next: true }, true))
        expect(home).not.toMatch(/Core Crew|business|trade we have|\bDepts?\./)
        expect(home).toContain('Wing')
        expect(home).toContain('Home Crew')
        expect(toolList({ crew: true, next: true }, true).map(tool => tool.name)).toEqual(toolList({ crew: true, next: true }).map(tool => tool.name))
        expect(JSON.stringify(toolList({ crew: true, next: true }))).toContain('Core Crew')
    })

    it('shows the crew of a home without Butler', async () => {
        const { call } = await setup({ boxes: [{ id: 'b1', name: 'Home Base', coworkerCount: 1 }, { id: 'b2', name: 'Kitchen', coworkerCount: 1 }], agents: [{ id: 'butler', name: 'Butler', description: 'Lead', status: 'idle', space_id: 'b1' }, { id: 'basil', name: 'Basil', description: 'Plans meals', status: 'idle', space_id: 'b2' }] })
        expect((await call('crew_status', { topic: 'crew' })).data).toEqual({ crewMembers: [{ name: 'Basil', dept: 'Kitchen', state: 'idle', description: 'Plans meals' }] })
    })

    it('lists Depts.', async () => {
        const { call } = await setup()
        expect((await call('crew_list_depts')).data).toEqual({ depts: [{ id: 'b1', name: 'Crew HQ', crewMembers: 1 }, { id: 'b2', name: 'Front Desk', crewMembers: 0 }] })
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

const CREW = ['crew_change_member', 'crew_change_instructions', 'crew_lend_app', 'crew_set_schedule', 'crew_list_models', 'crew_choose_model', 'crew_answer_question', 'crew_invite']

describe('what Chief reads', () => {
    it('said no forbidden word in any answer or refusal above', () => {
        expect(spoken.length).toBeGreaterThan(8)
        for (const text of spoken) expect(forbiddenIn(text), text).toEqual([])
    })

    it('says no forbidden word in descriptions, refusals or pace answers', () => {
        const texts = [...toolList({ crew: true, next: true }).flatMap(tool => [tool.description, JSON.stringify(tool.inputSchema)]), ...Object.values(CHIEF_TEXTS), ...Object.values(OUTCOME_TEXTS), ...Object.values(WAITING_PERSONAL), ...Object.values(PACE_TEXTS)]
        for (const text of texts) expect(forbiddenIn(text), text).toEqual([])
    })

    it('lists its tools, each input as JSON Schema, the newer ones only where they are on', () => {
        const newest = ['crew_answer_approval', 'crew_stop_member', 'crew_archive_chats', 'crew_add_skill', 'crew_set_webhook', 'crew_saved_key', 'crew_delete_key', 'crew_delete_member', 'crew_delete_dept']
        expect(CHIEF_TOOLS.map(tool => tool.name)).toEqual(['crew_list_templates', 'crew_install_template', 'crew_list_depts', 'crew_create_dept', 'crew_rename_dept', 'crew_create_member', 'crew_set_up', ...CREW.slice(0, -1), ...newest, 'crew_invite', 'crew_requests', 'crew_who_can', 'crew_list_apps', 'crew_status', 'crew_open_settings'])
        const without = (left: string[]) => CHIEF_TOOLS.map(tool => tool.name).filter(name => !left.includes(name))
        expect(toolList({ crew: false, next: false }).map(tool => tool.name)).toEqual(without([...CREW, 'crew_set_up', 'crew_open_settings', ...newest]))
        expect(toolList({ crew: true, next: false }).map(tool => tool.name)).toEqual(without(newest))
        for (const tool of toolList({ crew: true, next: true })) expect(tool.inputSchema).toMatchObject({ type: 'object' })
    })
})

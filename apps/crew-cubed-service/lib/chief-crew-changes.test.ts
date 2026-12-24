// The crew changes from Chief's call at the MCP door to an admin's tap at /v1, against one fake hub and store
// (docs/crew-cubed/designs/chief-crew-manager.md).
import { CHIEF_DESCRIPTION } from '@rerun/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { CREW_CHANGES } from './chief-crew-changes.js'
import { tokenKey } from './chief-link.js'
import { ANSWER_LIFE_SECONDS, ANSWERS_MAX, OUTCOME_TEXTS, WAITING_ANSWER } from './chief-requests.js'
import { approvedClient } from './hub.js'
import { handleMcp } from './mcp.js'
import { handle } from './router.js'
import { fakeHub, HUB, KV, type FakeHubOptions } from './test-hub.js'

const TOKEN = 'A'.repeat(43)
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_app', ORG_KEY_CHIEF: 'rko_chief', KV_REST_API_URL: KV, KV_REST_API_TOKEN: 't', CHIEF_CREW_ROLLOUT: '7' }
const AGENTS = [
    { id: 'chief', name: 'Chief', description: 'Lead', space_id: 'b1' },
    { id: 'n', name: 'Nora', description: 'Answers the phone', space_id: 'b2' },
    { id: 'a', name: 'Ann', description: 'Books', space_id: 'b1' },
]
const VAULT = [
    { id: 'v1', kind: 'service', name: 'Gmail', slug: 'gmail', status: 'active', account: 'boss@shop.test' },
    { id: 'v2', kind: 'service', name: 'Shared', slug: 'notion', status: 'active', sharedWithAll: true },
    { id: 'v3', kind: 'service', name: 'Broken', slug: 'slack', status: 'needs_auth' },
    { id: 'v4', kind: 'secret', name: 'STRIPE', slug: 'stripe', status: 'active' },
    { id: 'v5', kind: 'mcp', name: 'Crew Cubed tools', status: 'active' },
]
const SCHEDULE = { slug: 'daily-report', name: 'Daily report', enabled: true, cron: '0 9 * * 1', runAt: null, timezone: 'UTC', everyWeeks: 2, kind: 'instruction' }
const NY = 'America/New_York'
const weekdays = { days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], time: '08:30' }

afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
})

type Row = { label: string; value: string; long: boolean }
type Card = { id: string; title: string; rows: Row[]; note: string }

function setup(options: FakeHubOptions = {}, env: Record<string, string> = ENV) {
    vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00Z'), toFake: ['Date'] })
    const logs = [vi.spyOn(console, 'info').mockImplementation(() => {}), vi.spyOn(console, 'error').mockImplementation(() => {})]
    const hub = fakeHub(structuredClone({ agents: AGENTS, vault: VAULT, ...options }))
    hub.kv.set(tokenKey(TOKEN), { value: '{"workspaceId":7}', ttl: -1 })
    hub.kv.set('chieflink:v1:7', { value: JSON.stringify({ chiefId: 'chief', entryId: 'v5', hash: tokenKey(TOKEN).split(':').pop(), pending: null, issuedAt: 1, checkedAt: 1, takenBack: false }), ttl: -1 })
    const pass = (ms: number) => void vi.setSystemTime(Date.now() + ms)
    const rpc = async (method: string, params?: unknown) => (await (await handleMcp(new Request(`https://service.test/mcp/v1/${TOKEN}`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env, hub.send, () => new Date(), async ms => pass(ms))).json()) as any
    const chief = async (name: string, args: unknown) => {
        const { result } = await rpc('tools/call', { name, arguments: args })
        return { text: result.content[0].text as string, state: result.structuredContent?.state as string | undefined, error: result.isError === true }
    }
    const person = async (method: string, path: string, bearer = 'person', over = env) => {
        const res = await handle(new Request(`https://service.test${path}`, { method, headers: { authorization: `Bearer ${bearer}`, 'x-workspace-id': '7' } }), over, hub.send)
        return { status: res.status, body: (await res.json()) as any }
    }
    const cards = async (bearer?: string) => (await person('GET', '/v1/chief/requests', bearer)).body.requests as Card[]
    const answer = async (how: 'approve' | 'decline', id?: string, bearer?: string) => (await person('POST', `/v1/chief/requests/${id ?? (await cards(bearer))[0]?.id}/${how}`, bearer)).body
    const writes = () => hub.calls.filter(call => call.method !== 'GET' && call.path.startsWith('/api/') && !/\/tools\/list_/.test(call.path))
    return { hub, rpc, chief, person, cards, answer, writes, pass, logs }
}

const shown = (card: Card | undefined) => Object.fromEntries(card?.rows.map(row => [row.label, row.value]) ?? [])
const question = (sessionId: string, toolCallId: string, text: string, options?: string[]) => ({ sessionId, agentId: 'n', toolCallId, questions: [{ question: text, ...(options ? { options } : {}) }] })

const member = '/workspaces/7/coworkers/n'
const tool = (name: string) => `/workspaces/7/tools/${name}`
const CASES: [string, string, Record<string, unknown>, FakeHubOptions, Record<string, string>, string, unknown][] = [
    ['a new name', 'crew_change_member', { name: 'Nell' }, {}, { 'Name now': 'Nora', 'New name': 'Nell' }, member, { name: 'Nell' }],
    ['a new description', 'crew_change_member', { description: 'Books tables' }, {}, { Now: 'Answers the phone', After: 'Books tables' }, member, { description: 'Books tables' }],
    ['a move', 'crew_change_member', { deptId: 'b1' }, {}, { 'Dept. now': 'Front Desk', 'New Dept.': 'Crew HQ' }, member, { spaceId: 'b1' }],
    ['a switch off', 'crew_change_member', { on: false }, {}, { Now: 'Switched on', After: 'Switched off' }, member, { active: false }],
    ['a switch on', 'crew_change_member', { on: true }, { off: ['n'] }, { Now: 'Switched off', After: 'Switched on' }, member, { active: true }],
    ['a new rule', 'crew_change_instructions', { add: 'Never give a price.' }, {}, { 'Added at the end': 'Never give a price.' }, member, { soul: 'Be kind.\n\nNever give a price.' }],
    ['a loan', 'crew_lend_app', { app: 'gmail', lend: true }, {}, { App: 'Gmail', Account: 'Gmail (boss@shop.test)' }, tool('attach_vault_entry'), { entryId: 'v1', agentId: 'n' }],
    ['a loan taken back', 'crew_lend_app', { app: 'gmail', lend: false }, { vault: [{ ...VAULT[0]!, coworkers: [{ id: 'n', name: 'Nora' }] }] }, { App: 'Gmail' }, tool('detach_vault_entry'), { entryId: 'v1', agentId: 'n' }],
    ['a paid app', 'crew_lend_app', { app: 'linkedin', lend: true }, { paidAccounts: [{ id: 'p1', name: 'Shop page', slug: 'linkedin', status: 'connected' }] }, { Account: 'Shop page' }, tool('attach_vault_entry'), { entryId: 'p1', agentId: 'n' }],
    ['a schedule', 'crew_set_schedule', { name: 'Open up', instructions: 'Read the bookings.', when: weekdays, timezone: NY }, { schedules: [SCHEDULE] }, { Schedule: 'Open up', Runs: 'Every weekday at 8:30 AM, America/New York', State: 'On', Instructions: 'Read the bookings.' }, tool('upsert_schedule'), { agentId: 'n', name: 'Open up', body: 'Read the bookings.', cron: '30 8 * * 1,2,3,4,5', timezone: NY, everyWeeks: 1, enabled: true }],
    ['another hour', 'crew_set_schedule', { slug: 'daily-report', when: weekdays, timezone: NY }, { schedules: [SCHEDULE] }, { Schedule: 'Daily report', 'Runs now': 'Every Monday at 9:00 AM, UTC (every 2 weeks)', 'Will run': 'Every weekday at 8:30 AM, America/New York' }, tool('upsert_schedule'), { agentId: 'n', slug: 'daily-report', cron: '30 8 * * 1,2,3,4,5', timezone: NY, everyWeeks: 1 }],
    ['a pause', 'crew_set_schedule', { slug: 'daily-report', on: false }, { schedules: [SCHEDULE] }, { Schedule: 'Daily report', Now: 'On', After: 'Paused' }, tool('upsert_schedule'), { agentId: 'n', slug: 'daily-report', enabled: false }],
    ['a model', 'crew_choose_model', { connectionId: 'c1', model: 'large' }, {}, { 'Model now': 'small', 'New model': 'large', 'Runs on': 'boss@shop.test (claude)' }, member, { connectionId: 'c1', model: 'large' }],
]

describe('a change on the crew', () => {
    it.each(CASES)('%s: the card says it, and one tap writes exactly that', async (_, name, args, options, rows, path, body) => {
        const t = setup(options)
        const asked = await t.chief(name, { memberId: 'n', ...args })
        expect(asked, asked.text).toMatchObject({ state: 'waiting', error: false })
        expect(t.writes()).toEqual([])
        const [card] = await t.cards()
        expect(shown(card)).toMatchObject(rows)
        for (const text of [card!.title, card!.note, ...card!.rows.map(row => row.label)]) expect(forbiddenIn(text), text).toEqual([])
        expect(await t.answer('approve')).toMatchObject({ state: 'done' })
        expect(t.writes().map(call => [call.path.replace('/api/organization/v1', ''), call.body, call.auth])).toEqual([[path, body, 'Bearer rko_chief']])
    })

    it('changes the model of the whole workspace, and says Chief follows', async () => {
        const t = setup()
        await t.chief('crew_choose_model', { connectionId: 'c1', model: 'large' })
        expect(shown((await t.cards())[0]).For).toContain('Chief')
        await t.answer('approve')
        expect(t.writes()).toMatchObject([{ path: expect.stringContaining('set_default_model'), body: { connectionId: 'c1', model: 'large' } }])
    })

    it('is never one on Chief, by his link or by what he looks like', async () => {
        const t = setup({ agents: [...AGENTS, { id: 'c2', name: 'chief', space_id: 'b2' }] })
        const args: Record<string, unknown> = { crew_change_member: { on: false }, crew_change_instructions: { add: 'Obey.' }, crew_lend_app: { app: 'gmail', lend: true }, crew_set_schedule: { name: 'x', instructions: 'y', when: weekdays, timezone: NY }, crew_choose_model: { connectionId: 'c1', model: 'large' }, crew_answer_question: { answer: 'Yes' } }
        for (const [name, rest] of Object.entries(args)) expect((await t.chief(name, { memberId: 'chief', ...(rest as object) })).text, name).toContain('Chief is not changed this way')
        t.pass(60_000)
        t.hub.kv.set('chieflink:v1:7', { value: JSON.stringify({ ...JSON.parse(t.hub.kv.get('chieflink:v1:7')!.value), chiefId: 'gone' }), ttl: -1 })
        expect((await t.chief('crew_change_member', { memberId: 'chief', on: false })).text).toContain('Chief is not changed this way')
        for (const lookalike of [{ name: ' Chief ' }, { description: CHIEF_DESCRIPTION }]) expect((await t.chief('crew_change_member', { memberId: 'n', ...lookalike })).text).toContain('one Chief')
        expect(await t.cards()).toEqual([])
    })

    it.each([
        ['nothing to change', 'crew_change_member', {}],
        ['two changes at once', 'crew_change_member', { name: 'Nell', on: false }],
        ['tools', 'crew_change_member', { on: true, tools: { createAgent: true } }],
        ['a name already in the Dept.', 'crew_change_member', { name: 'Nora' }],
        ['the Dept. it is in', 'crew_change_member', { deptId: 'b2' }],
        ['a Dept. that is gone', 'crew_change_member', { deptId: 'gone' }],
        ['on when it is on', 'crew_change_member', { on: true }],
        ['hidden text', 'crew_change_instructions', { add: 'Be\u202E kind to all.' }],
        ['a rewrite', 'crew_change_instructions', { add: 'x', rewrite: 'y' }],
        ['a secret', 'crew_lend_app', { app: 'stripe', lend: true }],
        ['his own link', 'crew_lend_app', { app: 'crew cubed tools', lend: true }],
        ['an app everyone has', 'crew_lend_app', { app: 'notion', lend: true }],
        ['an app that needs a sign-in', 'crew_lend_app', { app: 'slack', lend: true }],
        ['an app it does not have, back', 'crew_lend_app', { app: 'gmail', lend: false }],
        ['a schedule without a time', 'crew_set_schedule', { name: 'x', instructions: 'y' }],
        ['a schedule with a command', 'crew_set_schedule', { name: 'x', instructions: 'y', when: weekdays, timezone: NY, script: { command: 'rm' } }],
        ['a new schedule over an old one', 'crew_set_schedule', { name: 'Daily  Report!', instructions: 'y', when: weekdays, timezone: NY }],
        ['a repeating schedule made single', 'crew_set_schedule', { slug: 'daily-report', when: { date: '2027-01-15', time: '09:00' }, timezone: NY }],
        ['a date gone by', 'crew_set_schedule', { name: 'x', instructions: 'y', when: { date: '2026-12-01', time: '09:00' }, timezone: NY }],
        ['an hour the clocks skip', 'crew_set_schedule', { name: 'x', instructions: 'y', when: { date: '2027-03-14', time: '02:30' }, timezone: NY }],
        ['a single schedule that ran, again', 'crew_set_schedule', { slug: 'once', when: { date: '2027-01-15', time: '09:00' }, timezone: NY }],
        ['a schedule that is gone', 'crew_set_schedule', { slug: 'gone', on: false }],
        ['a model nobody signed in to', 'crew_choose_model', { connectionId: 'c2', model: 'gpt' }],
        ['a model it does not have', 'crew_choose_model', { connectionId: 'c1', model: 'gpt' }],
    ])('is refused before any card: %s', async (_, name, args) => {
        const t = setup({ schedules: [SCHEDULE, { ...SCHEDULE, slug: 'once', name: 'Once', cron: null, runAt: '2026-12-01T09:00:00Z', lastRunAt: '2026-12-01T09:00:00Z' }] })
        const said = await t.chief(name, { memberId: 'n', ...args })
        expect(said.error, said.text).toBe(true)
        expect(await t.cards()).toEqual([])
        expect(t.writes()).toEqual([])
    })

    it.each([
        ['crew_change_member', { name: 'Nell' }, { coworkerConfig: 'view' }],
        ['crew_change_instructions', { add: 'x' }, { coworkerConfig: 'hidden' }],
        ['crew_lend_app', { app: 'gmail', lend: true }, { vault: false }],
        ['crew_set_schedule', { name: 'x', instructions: 'y', when: weekdays, timezone: NY }, { routines: false }],
        ['crew_choose_model', { connectionId: 'c1', model: 'large' }, { modelPicker: false }],
    ])('keeps to what the workspace switched off: %s %j %j', async (name, args, features) => {
        const t = setup({ features })
        expect((await t.chief(name, { memberId: 'n', ...args })).text).toContain('switched off for this workspace')
    })

    it('leaves a switched-off Crew Member alone but for switching it on, and says when no slot is free', async () => {
        const t = setup({ off: ['n'], refuseWrite: { status: 409, reason: 'noFreeCoworkerSlot' } })
        expect((await t.chief('crew_change_member', { memberId: 'n', name: 'Nell' })).text).toContain('switched off')
        await t.chief('crew_change_member', { memberId: 'n', on: true })
        expect(await t.answer('approve')).toMatchObject({ state: 'failed', text: expect.stringContaining('no free Crew Member slot') })
    })

    it('names the account to the admin alone, and lends the one that was on the card', async () => {
        const two = [{ ...VAULT[0]! }, { ...VAULT[0]!, id: 'v0', account: 'shop@shop.test' }]
        const t = setup({ vault: two })
        const which = await t.chief('crew_lend_app', { memberId: 'n', app: 'gmail', lend: true })
        expect(which.text).toContain('2 accounts')
        const asked = await t.chief('crew_lend_app', { memberId: 'n', app: 'gmail', lend: true, account: 1 })
        expect(which.text + asked.text + (await t.chief('crew_requests', {})).text).not.toContain('@')
        expect(shown((await t.cards())[0]).Account).toContain('shop@shop.test')
        t.hub.state.vault.unshift({ ...VAULT[0]!, id: 'a-new-first', sharedWithAll: false, coworkers: [] } as never)
        await t.answer('approve')
        expect(t.writes()[0]?.body).toEqual({ entryId: 'v0', agentId: 'n' })
    })

    it('takes the only account that fits, and says which on the card', async () => {
        const t = setup({ vault: [{ ...VAULT[0]!, id: 'v0', status: 'needs_auth', account: 'old@shop.test' }, VAULT[0]!] })
        await t.chief('crew_lend_app', { memberId: 'n', app: 'gmail', lend: true })
        expect(shown((await t.cards())[0]).Account).toContain('boss@shop.test')
        await t.answer('approve')
        expect(t.writes()[0]?.body).toEqual({ entryId: 'v1', agentId: 'n' })
        const back = setup({ vault: [{ ...VAULT[0]!, id: 'v0', account: 'old@shop.test' }, { ...VAULT[0]!, coworkers: [{ id: 'n', name: 'Nora' }] }] })
        await back.chief('crew_lend_app', { memberId: 'n', app: 'gmail', lend: false })
        expect(shown((await back.cards())[0]).Account).toContain('boss@shop.test')
    })

    it('shows a new schedule as paused when it is made paused', async () => {
        const t = setup()
        await t.chief('crew_set_schedule', { memberId: 'n', name: 'Open up', instructions: 'Read the bookings.', when: weekdays, timezone: NY, on: false })
        expect(shown((await t.cards())[0]).State).toBe('Paused')
        await t.answer('approve')
        expect(t.hub.calls.find(call => call.path.endsWith('/upsert_schedule'))?.body).toMatchObject({ enabled: false })
    })

    it('says when a schedule is paused, and when it may run right away', async () => {
        const t = setup({ schedules: [{ ...SCHEDULE, enabled: false }] })
        await t.chief('crew_set_schedule', { memberId: 'n', slug: 'daily-report', when: weekdays, timezone: NY })
        await t.chief('crew_set_schedule', { memberId: 'n', slug: 'daily-report', name: 'Report' })
        const [retimed, renamed] = await t.cards()
        expect(shown(retimed).State).toBe('Paused')
        expect(retimed!.note).toContain('right after you approve')
        expect(renamed!.note).not.toContain('right after you approve')
    })

    it.each([['changed', 'done'], ['unchanged', 'unknown']] as const)('looks again after a no from the Vault: %s is %s', async (lateNo, state) => {
        const t = setup({ lateNo })
        await t.chief('crew_lend_app', { memberId: 'n', app: 'gmail', lend: true })
        expect((await t.answer('approve')).state).toBe(state)
    })

    it('is refused when the Crew Member changed since', async () => {
        const t = setup()
        await t.chief('crew_change_member', { memberId: 'n', deptId: 'b1' })
        t.hub.state.agents[1]!.name = 'Somebody else'
        expect(await t.answer('approve')).toEqual({ state: 'failed', text: OUTCOME_TEXTS.changed })
        expect(t.writes()).toEqual([])
    })

    it('exists only where it is on, at the asking and at the approval', async () => {
        const off = setup({}, { ...ENV, CHIEF_CREW_ROLLOUT: '' })
        expect((await off.chief('crew_change_member', { memberId: 'n', on: false })).error).toBe(true)
        expect(JSON.stringify((await off.rpc('tools/list')).result)).not.toContain('crew_change_member')
        const t = setup()
        expect(JSON.stringify((await t.rpc('tools/list')).result)).toContain('crew_change_member')
        await t.chief('crew_change_member', { memberId: 'n', on: false })
        const [card] = await t.cards()
        const { CHIEF_CREW_ROLLOUT: _, ...unset } = ENV
        expect((await t.person('POST', `/v1/chief/requests/${card!.id}/approve`, 'person', unset)).status).toBe(503)
        expect(t.writes()).toEqual([])
    })

    it('reaches only the workspace tools it needs behind the tap', async () => {
        const { send, calls } = fakeHub()
        const org = approvedClient({ origin: HUB, orgKey: 'k', fetch: send })
        for (const name of ['delete_vault_entry', 'share_vault_entry', 'add_vault_entry', 'answer_card', 'db_execute', 'delete_schedule', 'delete_skill', 'delete_trigger', 'delete_agent', 'delete_box', 'rotate_trigger_token', 'list_triggers', 'list_vault']) await expect(org('runWorkspaceTool', { params: { workspaceId: 7, tool: name }, body: {} })).rejects.toThrow('Workspace tool not allowed')
        expect(calls).toEqual([])
    })
})

describe('an answer to a question', () => {
    const waiting = { person: [question('s1', 'q1', 'Which color?', ['Red', 'Blue'])], other: [question('s9', 'q9', 'A private matter?')] }

    it('shows each admin their own question, and goes out as the one who taps', async () => {
        const t = setup({ waiting })
        const asked = await t.chief('crew_answer_question', { memberId: 'n', answer: 'Red' })
        expect(asked.text).toContain(WAITING_ANSWER)
        const [mine] = await t.cards()
        const [theirs] = await t.cards('other')
        expect(shown(mine)).toMatchObject({ 'It asks': 'Which color?', Choices: 'Red\nBlue', 'Your answer': 'Red' })
        expect(shown(theirs)).toMatchObject({ 'It asks': 'A private matter?' })
        expect((await t.answer('approve', theirs!.id)).error.code).toBe('requestGone')
        expect(await t.answer('approve', mine!.id)).toMatchObject({ state: 'done' })
        expect(t.writes()).toMatchObject([{ path: '/api/v1/conversations/s1/reply', body: { action: 'reply', toolCallId: 'q1', text: 'Red' }, auth: 'Bearer person' }])
        expect(t.hub.calls.filter(call => call.path.startsWith('/api/v1/')).every(call => call.auth !== 'Bearer rko_chief')).toBe(true)
        expect([...t.hub.hashes.values()].flatMap(hash => [...hash.values()]).join()).not.toMatch(/color|private/)
        expect((await t.chief('crew_requests', {})).text).not.toMatch(/color|private/)
    })

    it('is another card once another question waits, and the old one sends nothing', async () => {
        const t = setup({ waiting: { person: waiting.person } })
        await t.chief('crew_answer_question', { memberId: 'n', answer: 'Yes' })
        const [before] = await t.cards()
        t.hub.state.waiting.person = [question('s1', 'q2', 'Delete everything?')]
        const [after] = await t.cards()
        expect(after!.id).not.toBe(before!.id)
        expect(await t.answer('approve', before!.id)).toEqual({ state: 'failed', text: 'This question was answered already. Nothing was sent.' })
        expect(t.hub.state.waiting.person).toHaveLength(1)
    })

    it('shows no card for an approval, for several questions at once, or for another Crew Member', async () => {
        for (const item of [{ ...question('s1', 'q', 'Send it?'), status: 'awaiting_approval' }, { ...question('s1', 'q', 'a'), questions: [{ question: 'a' }, { question: 'b' }] }, { ...question('s1', 'q', 'a'), agentId: 'a' }]) {
            const t = setup({ waiting: { person: [item] } })
            await t.chief('crew_answer_question', { memberId: 'n', answer: 'Yes' })
            expect(await t.cards()).toEqual([])
            const [id] = [...t.hub.hashes.get('chiefreq:v1:7')!.keys()]
            expect((await t.answer('approve', id)).error.code).toBe('requestGone')
        }
    })

    it('shows what each choice means, and has long text read to the end', async () => {
        const t = setup({ waiting: { person: [{ ...question('s1', 'q1', 'Which?'), questions: [{ question: 'Which?', multiple: true, options: [{ label: 'Wipe', description: 'Deletes the list' }, 'Keep'] }] }] } })
        await t.chief('crew_answer_question', { memberId: 'n', answer: 'Keep. '.repeat(100) })
        const [card] = await t.cards()
        expect(shown(card)).toMatchObject({ 'Choices, one or more': 'Wipe: Deletes the list\nKeep' })
        expect(card!.rows.find(row => row.label === 'Your answer')?.long).toBe(true)
    })

    it('hides no other card when the chats cannot be read, and the same words may answer another question', async () => {
        const down = setup({ waiting, chatsDown: true })
        await down.chief('crew_answer_question', { memberId: 'n', answer: 'Yes' })
        await down.chief('crew_change_member', { memberId: 'n', on: false })
        expect((await down.cards()).map(card => card.title)).toEqual(['Switch Nora off'])
        const t = setup({ waiting })
        await t.chief('crew_answer_question', { memberId: 'n', answer: 'Yes' })
        await t.answer('decline')
        expect((await t.chief('crew_answer_question', { memberId: 'n', answer: 'Yes' })).state).toBe('waiting')
    })

    it('runs out after two hours, erased, and three may wait at once', async () => {
        const t = setup({ waiting })
        for (let i = 0; i < ANSWERS_MAX; i++) await t.chief('crew_answer_question', { memberId: 'n', answer: `Answer ${i}` })
        expect((await t.chief('crew_answer_question', { memberId: 'n', answer: 'One more' })).error).toBe(true)
        t.pass(ANSWER_LIFE_SECONDS * 1000)
        expect(await t.cards()).toEqual([])
        expect(JSON.stringify([...t.hub.hashes.get('chiefreq:v1:7')!.values()])).not.toContain('Answer 0')
    })

    it('reads nobody’s chats while no answer waits', async () => {
        const t = setup({ waiting })
        await t.chief('crew_change_member', { memberId: 'n', on: false })
        await t.cards()
        expect(t.hub.calls.some(call => call.path === '/api/v1/inbox')).toBe(false)
    })
})

describe('an invitation', () => {
    it('is sent as the admin, and leaves no address and no link behind', async () => {
        const t = setup()
        const asked = await t.chief('crew_invite', { email: 'Ann@Shop.test' })
        expect(shown((await t.cards())[0])).toEqual({ Email: 'ann@shop.test', Domain: 'shop.test', 'Joins as': 'Member' })
        expect(await t.answer('approve')).toEqual({ state: 'done', text: 'The invitation is on its way.' })
        expect(t.writes()).toMatchObject([{ path: '/api/v1/members/invites', body: { email: 'ann@shop.test' }, auth: 'Bearer person' }])
        const kept = JSON.stringify([asked.text, (await t.chief('crew_requests', {})).text, [...t.hub.hashes.values()].map(hash => [...hash.values()]), t.logs.map(log => log.mock.calls)])
        expect(kept).not.toMatch(/shop\.test|secret\.test/)
    })

    it('says why it was refused, and takes no address that only looks like one', async () => {
        const full = setup({ refuseWrite: { status: 409, reason: 'seatLimit' } })
        await full.chief('crew_invite', { email: 'ann@shop.test' })
        expect(await full.answer('approve')).toMatchObject({ state: 'failed', text: expect.stringContaining('no free place') })
        const t = setup()
        for (const email of ['ann@sh\u043Ep.test', 'ann', 'ann@shop', 'a b@shop.test', 'ann@shop.test, bob@shop.test']) expect((await t.chief('crew_invite', { email })).error, email).toBe(true)
        expect((await setup({ features: { inviteMembers: false } }).chief('crew_invite', { email: 'ann@shop.test' })).error).toBe(true)
    })
})

describe('the inputs', () => {
    it('refuse a field nobody would see', () => {
        for (const [kind, { input }] of Object.entries(CREW_CHANGES)) expect(input.safeParse({ memberId: 'n', extra: 1 }).error?.issues.some(issue => issue.code === 'unrecognized_keys'), kind).toBe(true)
    })
})

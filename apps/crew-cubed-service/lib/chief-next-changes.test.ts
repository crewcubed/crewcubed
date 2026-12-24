// The newest changes from Chief's call to an admin's tap, against one fake hub and store
// (docs/crew-cubed/designs/chief-seven-gaps.md).
import { afterEach, describe, expect, it, vi } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { tokenKey } from './chief-link.js'
import { NEWEST_CHANGES } from './chief-next-changes.js'
import { handleMcp } from './mcp.js'
import { handle } from './router.js'
import { fakeHub, HUB, KV, type FakeHubOptions } from './test-hub.js'

const TOKEN = 'A'.repeat(43)
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_app', ORG_KEY_CHIEF: 'rko_chief', KV_REST_API_URL: KV, KV_REST_API_TOKEN: 't', CHIEF_CREW_ROLLOUT: 'all', CHIEF_NEXT_ROLLOUT: '7' }
const AGENTS = [
    { id: 'chief', name: 'Chief', description: 'Lead', space_id: 'b1' },
    { id: 'n', name: 'Nora', description: 'Answers the phone', space_id: 'b2' },
    { id: 'a', name: 'Ann', description: 'Books', space_id: 'b1' },
]
const VAULT = [
    { id: 'v1', kind: 'service', name: 'Gmail', slug: 'gmail', status: 'active', account: 'boss@shop.test', coworkers: [{ id: 'n', name: 'Nora' }] },
    { id: 'v2', kind: 'secret', name: 'Shop Key', status: 'active' },
    { id: 'v3', kind: 'secret', name: 'Twin', status: 'active' },
    { id: 'v4', kind: 'secret', name: 'Twin', status: 'active' },
    { id: 'v5', kind: 'mcp', name: 'Crew Cubed tools', status: 'active' },
    { id: 'v6', kind: 'secret', name: 'For All', status: 'active', sharedWithAll: true },
]
const BOXES = [{ id: 'b1', name: 'Crew HQ', coworkerCount: 2 }, { id: 'b2', name: 'Front Desk', coworkerCount: 1 }, { id: 'b3', name: 'Old Club', coworkerCount: 0 }]

afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
})

type Row = { label: string; value: string; long: boolean }
type Card = { id: string; title: string; rows: Row[]; note: string }

function setup(options: FakeHubOptions = {}, env: Record<string, string> = ENV) {
    vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00Z'), toFake: ['Date'] })
    const logs = [vi.spyOn(console, 'info').mockImplementation(() => {}), vi.spyOn(console, 'error').mockImplementation(() => {})]
    const hub = fakeHub(structuredClone({ agents: AGENTS, vault: VAULT, boxes: BOXES, ...options }))
    hub.kv.set(tokenKey(TOKEN), { value: '{"workspaceId":7}', ttl: -1 })
    hub.kv.set('chieflink:v1:7', { value: JSON.stringify({ chiefId: 'chief', entryId: 'v5', hash: tokenKey(TOKEN).split(':').pop(), pending: null, issuedAt: 1, checkedAt: 1, takenBack: false }), ttl: -1 })
    const pass = (ms: number) => void vi.setSystemTime(Date.now() + ms)
    const chief = async (name: string, args: unknown) => {
        const { result } = (await (await handleMcp(new Request(`https://service.test/mcp/v1/${TOKEN}`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env, hub.send, () => new Date(), async ms => pass(ms))).json()) as any
        return { text: result.content[0].text as string, state: result.structuredContent?.state as string | undefined, error: result.isError === true }
    }
    const person = async (method: string, path: string, bearer = 'person', over = env) => {
        const res = await handle(new Request(`https://service.test${path}`, { method, headers: { authorization: `Bearer ${bearer}`, 'x-workspace-id': '7' } }), over, hub.send)
        return { status: res.status, body: (await res.json()) as any }
    }
    const cards = async (bearer?: string) => (await person('GET', '/v1/chief/requests', bearer)).body.requests as Card[]
    const answer = async (how: 'approve' | 'decline', id?: string, bearer?: string) => (await person('POST', `/v1/chief/requests/${id ?? (await cards(bearer))[0]?.id}/${how}`, bearer)).body
    const writes = () => hub.calls.filter(call => call.method !== 'GET' && call.path.startsWith('/api/') && !/\/tools\/(list_|get_)/.test(call.path)).map(call => ({ method: call.method, path: call.path.replace('/api/organization/v1/workspaces/7', ''), body: call.body, auth: call.auth }))
    const stored = () => JSON.stringify([...hub.hashes.values()].flatMap(hash => [...hash.values()]))
    return { hub, chief, person, cards, answer, writes, pass, logs, stored }
}

const shown = (card: Card | undefined) => Object.fromEntries(card?.rows.map(row => [row.label, row.value]) ?? [])
const KEY = 'Bearer rko_chief'
const ME = 'Bearer person'

describe('an approval a Crew Member waits for', () => {
    const ask = (toolCallId: string, ...approvals: { action: string; detail?: string }[]) => ({ sessionId: 's1', agentId: 'n', toolCallId, approvals })
    const waiting = { person: [ask('q1', { action: 'Email the list', detail: 'To 40 people' })], other: [{ ...ask('q9', { action: 'A private matter' }), sessionId: 's9' }] }

    it('shows the whole ask to the admin it waits on, and goes out as them', async () => {
        const t = setup({ waiting })
        expect((await t.chief('crew_answer_approval', { memberId: 'n' })).state).toBe('waiting')
        const [mine] = await t.cards()
        const [theirs] = await t.cards('other')
        expect(mine!.title).toBe('Nora asks for your OK')
        expect(shown(mine)).toMatchObject({ 'It wants to': 'Email the list', Details: 'To 40 people' })
        expect(shown(theirs)).toMatchObject({ 'It wants to': 'A private matter' })
        expect((await t.answer('approve', theirs!.id)).error.code).toBe('requestGone')
        expect(await t.answer('approve', mine!.id)).toMatchObject({ state: 'done' })
        expect(t.writes()).toEqual([{ method: 'POST', path: '/api/v1/conversations/s1/reply', body: { action: 'approve', toolCallId: 'q1' }, auth: ME }])
        expect(t.stored()).not.toMatch(/Email|private/)
        expect((await t.chief('crew_requests', {})).text).not.toMatch(/Email|private/)
    })

    it('tells the Crew Member no on Decline', async () => {
        const t = setup({ waiting })
        await t.chief('crew_answer_approval', { memberId: 'n' })
        expect(await t.answer('decline')).toEqual({ state: 'declined', text: 'Nora was told no.' })
        expect(t.writes()).toMatchObject([{ body: { action: 'deny', toolCallId: 'q1' }, auth: ME }])
        // Another approval of the same Crew Member may be brought up the same day.
        expect((await t.chief('crew_answer_approval', { memberId: 'n' })).state).toBe('waiting')
    })

    it('answers the one that was on screen, or nothing', async () => {
        for (const how of ['approve', 'decline'] as const) {
            const t = setup({ waiting: { person: waiting.person } })
            await t.chief('crew_answer_approval', { memberId: 'n' })
            const [before] = await t.cards()
            t.hub.state.waiting.person = [ask('q2', { action: 'Delete the list' })]
            expect((await t.cards())[0]!.id).not.toBe(before!.id)
            expect((await t.answer(how, before!.id)).state).toBe(how === 'approve' ? 'failed' : 'declined')
            expect(t.hub.state.waiting.person).toHaveLength(1)
        }
    })

    it('numbers several asks, and shows none with text nobody can see', async () => {
        const two = setup({ waiting: { person: [ask('q1', { action: 'One' }, { action: 'Two', detail: 'More' })] } })
        await two.chief('crew_answer_approval', { memberId: 'n' })
        expect(shown((await two.cards())[0])).toMatchObject({ 'It wants to (1 of 2)': 'One', 'It wants to (2 of 2)': 'Two', 'Details (2 of 2)': 'More' })
        for (const hidden of [{ action: 'Send\u202E it' }, { action: 'Send it', detail: 'a\u200Bb' }]) {
            const t = setup({ waiting: { person: [ask('q1', hidden)] } })
            await t.chief('crew_answer_approval', { memberId: 'n' })
            expect(await t.cards()).toEqual([])
        }
    })

    it('has every ask read to its end, with nothing pushed below blank lines', async () => {
        const t = setup({ waiting: { person: [ask('q1', { action: `Send the report${'\n'.repeat(200)}`, detail: `a${'\n'.repeat(200)}Wipe it` })] } })
        await t.chief('crew_answer_approval', { memberId: 'n' })
        expect((await t.cards())[0]!.rows).toEqual(expect.arrayContaining([{ label: 'It wants to', value: 'Send the report', long: true }, { label: 'Details', value: 'a\n\nWipe it', long: true }]))
    })

    it('keeps waiting when the no could not be sent', async () => {
        const t = setup({ waiting })
        await t.chief('crew_answer_approval', { memberId: 'n' })
        const [card] = await t.cards()
        const down = await handle(new Request(`https://service.test/v1/chief/requests/${card!.id}/decline`, { method: 'POST', headers: { authorization: ME, 'x-workspace-id': '7' } }), ENV, (async (url, init) => (String(url).endsWith('/reply') ? Response.json({ error: 'down' }, { status: 502 }) : t.hub.send(url, init))) as typeof fetch)
        expect(down.status).toBeGreaterThanOrEqual(500)
        expect(JSON.stringify(await down.json())).toContain('may have been sent')
        expect(await t.cards()).toHaveLength(1)
    })
})

describe('old chats', () => {
    const chat = (id: string, title: string, over = {}) => ({ id, agentId: 'n', title, updatedAt: '2026-10-01T00:00:00Z', ...over })
    const chats = [chat('c1', 'Party  plan'), chat('c2', 'Still open', { status: 'awaiting_question' }), chat('c3', 'General', { kind: 'general' }), chat('c4', 'Last week', { updatedAt: '2026-12-15T00:00:00Z' }), chat('c5', 'Ann’s', { agentId: 'a' }), chat('c6', 'Sup\u202Epliers')]
    const ask = { memberId: 'n', olderThanDays: 30 }

    it('archives the finished ones on the card, as the admin, and no other', async () => {
        const t = setup({ chats })
        await t.chief('crew_archive_chats', ask)
        const [card] = await t.cards()
        expect(shown(card)).toMatchObject({ Chats: 'Party plan\nA chat without a readable name', 'Not used for': '30 days or more' })
        t.hub.state.chats.push(chat('c7', 'Came later'))
        expect(await t.answer('approve', card!.id)).toEqual({ state: 'done', text: '2 old chats with Nora are archived.' })
        expect(t.writes()).toEqual(['c1', 'c6'].map(id => ({ method: 'POST', path: `/api/v1/conversations/${id}/archive`, body: undefined, auth: ME })))
        expect((await t.chief('crew_requests', {})).text + t.stored()).not.toContain('Party')
    })

    it('leaves one used since the card, and says what could not be archived', async () => {
        const t = setup({ chats: [chat('c1', 'One'), chat('c2', 'Two'), chat('c3', 'Three')], archiveFails: ['c2'] })
        await t.chief('crew_archive_chats', ask)
        const [card] = await t.cards()
        t.hub.state.chats[0]!.updatedAt = '2026-12-22T11:00:00Z'
        expect(await t.answer('approve', card!.id)).toEqual({ state: 'unknown', text: '1 old chat with Nora is archived. 1 gave no clear answer. Ask again for those.' })
        expect(t.hub.state.chats.map(({ id }) => id)).toEqual(['c1', 'c2'])
    })

    it('shows twenty at most and says there are more, and no card when there is none', async () => {
        const many = setup({ chats: Array.from({ length: 25 }, (_, i) => chat(`c${i}`, `Chat ${i}`)) })
        await many.chief('crew_archive_chats', ask)
        const [card] = await many.cards()
        expect(shown(card)['The first 20 of your old chats']!.split('\n')).toHaveLength(20)
        await many.answer('approve')
        expect(many.hub.state.chats).toHaveLength(5)
        const none = setup({ chats: [] })
        await none.chief('crew_archive_chats', ask)
        expect(await none.cards()).toEqual([])
    })
})

describe('a stop', () => {
    it('stops every run it has at the tap, not those at the asking', async () => {
        const t = setup({ running: { n: ['r1'] } })
        await t.chief('crew_stop_member', { memberId: 'n' })
        t.hub.state.running.n = ['r1', 'r2']
        expect(await t.answer('approve')).toMatchObject({ state: 'done' })
        expect(t.writes().map(({ path, body, auth }) => [path, body, auth])).toEqual(['r1', 'r2'].map(runId => ['/tools/cancel_run', { agentId: 'n', runId }, KEY]))
    })

    it('is refused when nothing runs, also at the tap, and says when a part went on', async () => {
        expect((await setup().chief('crew_stop_member', { memberId: 'n' })).text).toContain('not working right now')
        const over = setup({ running: { n: ['r1'] } })
        await over.chief('crew_stop_member', { memberId: 'n' })
        over.hub.state.running.n = []
        expect((await over.answer('approve')).state).toBe('failed')
        expect(over.writes()).toEqual([])
        const part = setup({ running: { n: ['r1', 'r2'] }, stopFails: ['r2'] })
        await part.chief('crew_stop_member', { memberId: 'n' })
        expect(await part.answer('approve')).toMatchObject({ state: 'unknown', text: expect.stringContaining('part of its work') })
    })
})

describe('a skill and a webhook trigger', () => {
    const skill = { memberId: 'n', name: 'Refunds', whenToUse: 'Somebody wants money back', instructions: 'Ask for the receipt.' }

    it('shows the whole skill, and writes exactly that', async () => {
        const t = setup()
        await t.chief('crew_add_skill', skill)
        const [card] = await t.cards()
        expect(card!.rows).toEqual(expect.arrayContaining([{ label: 'Skill', value: 'Refunds', long: false }, { label: 'Used when', value: skill.whenToUse, long: true }, { label: 'What it says', value: skill.instructions, long: true }]))
        await t.answer('approve')
        expect(t.writes()).toEqual([{ method: 'POST', path: '/tools/upsert_skill', body: { agentId: 'n', name: 'Refunds', description: skill.whenToUse, body: skill.instructions }, auth: KEY }])
    })

    it('never replaces a skill, by its name or its file, nor when the list could not be read', async () => {
        for (const holds of [{ skills: [{ slug: 'refunds', name: 'Money back' }] }, { skills: [{ slug: 'x', name: 'refunds' }] }, { skills: [], unavailable: ['skills'] }]) expect((await setup({ holds: { n: holds } }).chief('crew_add_skill', skill)).error).toBe(true)
        const t = setup()
        for (const wrong of [{ files: [{ path: 'a', content: 'b' }] }, { instructions: '---\nname: other\n---\nx' }, { name: '!!!' }, { instructions: 'a\u202Eb' }]) expect((await t.chief('crew_add_skill', { ...skill, ...wrong })).error).toBe(true)
        expect(await t.cards()).toEqual([])
    })

    it('sets a webhook trigger and tells nobody its address', async () => {
        const t = setup()
        await t.chief('crew_set_webhook', { memberId: 'n', name: 'New order', instructions: 'Greet the buyer.' })
        expect(shown((await t.cards())[0])).toMatchObject({ 'Webhook Trigger': 'New order', State: 'On', Instructions: 'Greet the buyer.' })
        const said = await t.answer('approve')
        expect(said.state).toBe('done')
        expect(t.writes()).toMatchObject([{ path: '/tools/upsert_trigger', body: { agentId: 'n', name: 'New order', body: 'Greet the buyer.', enabled: true } }])
        const read = JSON.stringify([said, await t.chief('crew_requests', {}), t.stored(), t.logs.flatMap(log => log.mock.calls)])
        expect(read).not.toMatch(/PRIVATE|hook\//)
    })

    it('pauses and changes one it has', async () => {
        const holds = { n: { triggers: [{ slug: 'new-order', name: 'New order', enabled: true }] } }
        const t = setup({ holds })
        expect((await t.chief('crew_set_webhook', { memberId: 'n', name: 'new order', on: true })).error).toBe(true)
        expect((await t.chief('crew_set_webhook', { memberId: 'n', name: 'Other', on: false })).error).toBe(true)
        await t.chief('crew_set_webhook', { memberId: 'n', name: 'new order', on: false })
        expect(shown((await t.cards())[0])).toMatchObject({ Now: 'On', After: 'Paused' })
        await t.answer('approve')
        await t.chief('crew_set_webhook', { memberId: 'n', name: 'New order', instructions: 'Say hi.' })
        await t.answer('approve')
        expect(t.writes().map(({ body }) => body)).toEqual([{ agentId: 'n', slug: 'new-order', enabled: false }, { agentId: 'n', slug: 'new-order', body: 'Say hi.' }])
    })
})

describe('saved keys and logins', () => {
    it.each([
        ['renames', { name: 'gmail', newName: 'Office Mail' }, { Name: 'Gmail', Kind: 'App login', 'New name': 'Office Mail' }, '/tools/rename_vault_entry', { entryId: 'v1', name: 'Office Mail' }],
        ['lends', { name: 'shop key', lendTo: 'n' }, { Name: 'Shop Key', Kind: 'Key', After: 'It can use this key' }, '/tools/attach_vault_entry', { entryId: 'v2', agentId: 'n' }],
    ] as const)('%s one', async (_, args, rows, path, body) => {
        const t = setup()
        expect((await t.chief('crew_saved_key', args)).state).toBe('waiting')
        expect(shown((await t.cards())[0])).toMatchObject(rows)
        await t.answer('approve')
        expect(t.writes()).toEqual([{ method: 'POST', path, body, auth: KEY }])
    })

    it('never touches a server, his own link, or one of two with the same name', async () => {
        const t = setup()
        for (const name of ['Crew Cubed tools', 'Twin', 'Nothing', 'boss@shop.test']) {
            expect((await t.chief('crew_delete_key', { name })).error, name).toBe(true)
            expect((await t.chief('crew_saved_key', { name, newName: 'x' })).error, name).toBe(true)
        }
        for (const args of [{ name: 'Gmail', lendTo: 'n' }, { name: 'Shop Key', lendTo: 'chief' }, { name: 'Shop Key', newName: 'Gmail' }, { name: 'Shop Key', newName: 'x', lendTo: 'n' }, { name: 'Shop Key' }]) expect((await t.chief('crew_saved_key', args)).error, JSON.stringify(args)).toBe(true)
        expect(await t.cards()).toEqual([])
    })

    it('tells who has a key on the card only, and writes nothing when it is so already', async () => {
        for (const [args, now] of [[{ name: 'For All', lendTo: 'n' }, 'Every Crew Member has it'], [{ name: 'Shop Key', takeBackFrom: 'n' }, 'It does not have this key']] as const) {
            const t = setup()
            const asked = await t.chief('crew_saved_key', args)
            expect(asked.state).toBe('waiting')
            expect(asked.text).not.toContain(now)
            expect(shown((await t.cards())[0])).toMatchObject({ Now: now, After: 'Nothing changes' })
            expect((await t.answer('approve')).text).toContain('nothing changed')
            expect(t.writes()).toEqual([])
        }
    })

    it('says nothing of an account or who has it to Chief', async () => {
        const t = setup()
        const asked = await t.chief('crew_delete_key', { name: 'Gmail' })
        expect(asked.text).not.toMatch(/boss|Nora/)
        expect(shown((await t.cards())[0])).toMatchObject({ Account: 'boss@shop.test', 'Who loses it': 'Nora' })
    })
})

describe('a delete', () => {
    const CASES: [string, string, Record<string, unknown>, string, { method: string; path: string; auth: string }][] = [
        ['a saved login', 'crew_delete_key', { name: 'Gmail' }, 'Really delete this saved key or login?', { method: 'DELETE', path: '/api/v1/vault/v1', auth: ME }],
        ['a Crew Member', 'crew_delete_member', { memberId: 'n' }, 'Really delete Nora?', { method: 'DELETE', path: '/api/v1/agents/n', auth: ME }],
        ['an empty Dept.', 'crew_delete_dept', { deptId: 'b3' }, 'Really delete the Dept. Old Club?', { method: 'DELETE', path: '/boxes/b3', auth: KEY }],
    ]

    it.each(CASES)('%s takes two cards, and a double tap is one', async (_, tool, args, title, write) => {
        const t = setup()
        await t.chief(tool, args)
        const [first] = await t.cards()
        expect(await t.answer('approve', first!.id)).toMatchObject({ state: 'waiting' })
        expect((await t.answer('approve', first!.id)).error.code).toBe('requestGone')
        expect(t.writes()).toEqual([])
        const [second, ...others] = await t.cards()
        expect(others).toEqual([])
        expect(second!.id).not.toBe(first!.id)
        expect(second).toMatchObject({ title, rows: first!.rows, note: expect.stringContaining('cannot be undone') })
        expect((await t.chief('crew_requests', {})).text).toContain('two approvals')
        expect(await t.answer('approve', second!.id)).toMatchObject({ state: 'done' })
        expect(t.writes()).toMatchObject([write])
        expect((await t.answer('approve', second!.id)).error.code).toBe('requestGone')
        expect(t.writes()).toHaveLength(1)
    })

    it.each(CASES)('%s is kept by a no on the second card', async (_, tool, args) => {
        const t = setup()
        await t.chief(tool, args)
        await t.answer('approve')
        expect((await t.answer('decline')).state).toBe('declined')
        expect(await t.cards()).toEqual([])
        expect(t.writes()).toEqual([])
    })

    it('says what is lost, and does nothing when that changed between the cards', async () => {
        const holds = { n: { skills: [{ slug: 'r', name: 'Refunds' }], schedules: [{ slug: 'd', name: 'Daily' }] } }
        const t = setup({ holds })
        await t.chief('crew_delete_member', { memberId: 'n' })
        expect(shown((await t.cards())[0])).toMatchObject({ 'Its skills': 'Refunds', 'Its schedules': 'Daily', 'Its webhook triggers': 'None' })
        await t.answer('approve')
        t.hub.state.agents.find(agent => agent.id === 'n')!.name = 'Nell'
        expect((await t.answer('approve')).state).toBe('failed')
        expect(t.writes()).toEqual([])
        const off = setup({ off: ['n'] })
        await off.chief('crew_delete_member', { memberId: 'n' })
        expect(shown((await off.cards())[0]).Also).toContain('switched off')
    })

    it('is never of Chief, nor of a Dept. with somebody in it or the last one', async () => {
        const t = setup()
        expect((await t.chief('crew_delete_member', { memberId: 'chief' })).text).toContain('Chief is not changed this way')
        expect((await t.chief('crew_delete_dept', { deptId: 'b2' })).text).toContain('still has Crew Members')
        expect((await setup({ boxes: [{ id: 'b1', name: 'Crew HQ', coworkerCount: 0 }] }).chief('crew_delete_dept', { deptId: 'b1' })).text).toContain('only Dept.')
        await t.chief('crew_delete_dept', { deptId: 'b3' })
        await t.answer('approve')
        t.hub.state.boxes.find(box => box.id === 'b3')!.coworkerCount = 1
        expect((await t.answer('approve')).state).toBe('failed')
        expect(t.writes()).toEqual([])
    })

    it('does not say deleted while the Crew Member is still there', async () => {
        const t = setup()
        await t.chief('crew_delete_member', { memberId: 'n' })
        await t.answer('approve')
        const nora = t.hub.state.agents.find(agent => agent.id === 'n')!
        const [card] = await t.cards()
        const res = await handle(new Request(`https://service.test/v1/chief/requests/${card!.id}/approve`, { method: 'POST', headers: { authorization: ME, 'x-workspace-id': '7' } }), ENV, (async (url, init) => {
            const answer = await t.hub.send(url, init)
            if (init?.method === 'DELETE') t.hub.state.agents.push(nora)
            return answer
        }) as typeof fetch)
        expect(await res.json()).toMatchObject({ state: 'unknown', text: expect.stringContaining('may not be deleted') })
    })

    it('shows no name that reads in another order', async () => {
        const t = setup({ holds: { n: { schedules: [{ slug: 'd', name: 'Da\u202Eily' }] } } })
        await t.chief('crew_delete_member', { memberId: 'n' })
        expect(shown((await t.cards())[0])['Its schedules']).toBe('One without a readable name')
    })

    it('says why the workspace refused it', async () => {
        const t = setup({ refuseWrite: { status: 403, reason: 'coworkerManageOnly' } })
        await t.chief('crew_delete_member', { memberId: 'n' })
        await t.answer('approve')
        expect(await t.answer('approve')).toEqual({ state: 'failed', text: 'Your workspace refused it, so nothing changed.' })
    })
})

describe('all of them', () => {
    const TOOLS: Record<string, [string, Record<string, unknown>]> = {
        answerApproval: ['crew_answer_approval', { memberId: 'n' }],
        archiveChats: ['crew_archive_chats', { memberId: 'n', olderThanDays: 30 }],
        stopWork: ['crew_stop_member', { memberId: 'n' }],
        addSkill: ['crew_add_skill', { memberId: 'n', name: 'Refunds', whenToUse: 'Money back', instructions: 'Ask.' }],
        setWebhook: ['crew_set_webhook', { memberId: 'n', name: 'New order', instructions: 'Greet.' }],
        savedKey: ['crew_saved_key', { name: 'Shop Key', lendTo: 'n' }],
        deleteKey: ['crew_delete_key', { name: 'Shop Key' }],
        deleteMember: ['crew_delete_member', { memberId: 'n' }],
        deleteDept: ['crew_delete_dept', { deptId: 'b3' }],
    }
    const options: FakeHubOptions = { running: { n: ['r1'] }, waiting: { person: [{ sessionId: 's1', agentId: 'n', toolCallId: 'q1', approvals: [{ action: 'Send it' }] }] }, chats: [{ id: 'c1', agentId: 'n', title: 'Old', updatedAt: '2026-10-01T00:00:00Z' }] }

    it.each(Object.entries(TOOLS))('%s speaks our words and stops where it is not on, also at the tap', async (kind, [tool, args]) => {
        expect(Object.keys(NEWEST_CHANGES)).toContain(kind)
        const off = { ...ENV, CHIEF_NEXT_ROLLOUT: '' }
        expect((await setup(options, off).chief(tool, args)).error).toBe(true)
        const t = setup(options)
        await t.chief(tool, args)
        const [card] = await t.cards()
        for (const text of [card!.title, card!.note, ...card!.rows.map(row => row.label)]) expect(forbiddenIn(text), text).toEqual([])
        expect((await t.person('POST', `/v1/chief/requests/${card!.id}/approve`, 'person', off)).status).toBe(503)
        expect(t.writes()).toEqual([])
        const said = await t.answer('approve')
        expect(forbiddenIn(said.text), said.text).toEqual([])
    })

    it('covers every one', () => {
        expect(Object.keys(TOOLS).sort()).toEqual(Object.keys(NEWEST_CHANGES).sort())
    })

    it.each(Object.entries(TOOLS))('%s is refused by the features the workspace switched off', async (kind, [tool, args]) => {
        const closed = { setWebhook: { routines: false }, savedKey: { vault: false }, deleteKey: { vault: false }, addSkill: { coworkerConfig: 'view' }, deleteMember: { coworkerConfig: 'view' } }[kind]
        if (!closed) return
        expect((await setup({ ...options, features: closed }).chief(tool, args)).text).toContain('switched off for this workspace')
    })
})

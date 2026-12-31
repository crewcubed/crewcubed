// A fake hub organization API and Upstash store for Chief's tests (chief-tools.test.ts, mcp.test.ts).
// router.test.ts keeps its own fake for the phone's door.
export const HUB = 'https://hub.test'
export const KV = 'https://kv.test'
const BASE = '/api/organization/v1'

export type FakeBox = { id: string; name: string; coworkerCount: number }
type FakeAgent = { id: string; name: string; description?: string; status?: string; tools?: unknown; created_at?: string; space_id?: string; handle?: string; look?: unknown; soul?: string }
export type FakeTemplate = { id: string; name: string; coworkers: { name: string; role: string }[]; reach?: 'all' | 'internal' }

export type FakeVaultEntry = { id: string; kind: string; name: string; slug?: string; status: string; account?: string; sharedWithAll?: boolean; coworkers?: { id: string; name: string }[] }

export type FakeHubOptions = {
    status?: string
    creditGiven?: boolean
    leftMicros?: number
    spentPerDayMicros?: number
    usageFeature?: boolean
    templates?: FakeTemplate[]
    boxes?: FakeBox[]
    agents?: FakeAgent[]
    vault?: FakeVaultEntry[]
    skills?: Record<string, { name: string; description: string; body?: string }[]>
    vaultMissing?: boolean
    vaultCrewUnread?: boolean
    paidAccounts?: { id?: string; name?: string; slug: string; status: string; coworkers?: { id: string }[] }[]
    // Ids switched off: the hub reads nothing of them.
    off?: string[]
    schedules?: Record<string, unknown>[]
    // What a Crew Member has already, by its id, and what could not be read of it.
    holds?: Record<string, { skills?: unknown[]; schedules?: unknown[]; triggers?: unknown[]; unavailable?: string[] }>
    // What each Crew Member is doing, by its id.
    running?: Record<string, string[]>
    // Runs whose stop fails.
    stopFails?: string[]
    // Every person's finished chats.
    chats?: { id: string; agentId: string; title: string; status?: string; kind?: string; updatedAt: string }[]
    archiveFails?: string[]
    connections?: { id: string; name: string; provider: string; models: string[]; connected: boolean }[]
    features?: Record<string, unknown>
    // What each person's app sees waiting, by the bearer of their session.
    waiting?: Record<string, { sessionId: string; agentId: string; toolCallId: string; questions?: { question: string; options?: (string | { label: string; description: string })[]; multiple?: boolean }[]; approvals?: { action: string; detail?: string }[]; status?: string }[]>
    // A refusal of any write on a Crew Member, with the hub's reason.
    // A no from the Vault, after the change was made or before.
    lateNo?: 'changed' | 'unchanged'
    // The person's chats do not answer.
    chatsDown?: boolean
    refuseWrite?: { status: number; reason?: string }
    // What add_vault_entry does: answer, fail before keeping anything, or keep the entry and lose the answer.
    addVault?: 'ok' | 'error' | 'lost'
    create?: 'ok' | 'noSlot' | 'timeout' | 'refused'
    // What happens to one Crew Member, by its name.
    createFails?: Record<string, 'lost' | 'refused'>
    onCreate?: () => void
    createSwitchedOff?: boolean
    pictures?: { id: string; name: string }[] | 'down'
    machine?: string
    // Called with the address of a new link while the hub adds it, as the real hub dials it.
    onDial?: (url: string) => Promise<void>
    // What installTemplates does: answer, answer with alreadyInstalled, hang past the timeout, or fail.
    install?: 'ok' | 'already' | 'error' | 'busy' | 'timeout' | 'refused'
    // The last of the Core Crew is not made.
    installMisses?: boolean
    // New Depts. the hub leaves out of a call that made others.
    deptFails?: string[]
    kvDown?: boolean
    // Who the person behind /api/v1/me is.
    role?: 'admin' | 'member'
    // What createBoxes and renameBox do.
    dept?: 'ok' | 'lost' | 'busy'
}

export type HubCall = { method: string; path: string; body?: unknown; auth: string | null; query: string }

export function fakeHub(options: FakeHubOptions = {}) {
    const calls: HubCall[] = []
    const kv = new Map<string, { value: string; ttl: number }>()
    const hashes = new Map<string, Map<string, string>>()
    const state = {
        boxes: [...(options.boxes ?? [{ id: 'b1', name: 'Crew HQ', coworkerCount: 1 }, { id: 'b2', name: 'Front Desk', coworkerCount: 0 }])],
        agents: [...(options.agents ?? [{ id: 'chief', name: 'Chief', description: 'Lead', status: 'idle', space_id: 'b1', handle: 'chief', soul: 'secret soul' }])],
        vault: [...(options.vault ?? [])].map(entry => ({ sharedWithAll: false, coworkers: [], ...entry })) as Required<Pick<FakeVaultEntry, 'id' | 'kind' | 'name' | 'status' | 'sharedWithAll' | 'coworkers'>>[],
        waiting: structuredClone(options.waiting ?? {}),
        chats: structuredClone(options.chats ?? []),
        running: structuredClone(options.running ?? {}),
        off: [...(options.off ?? [])],
        schedules: [...(options.schedules ?? [])],
        templates: options.templates ?? [
            { id: 't-barber', name: 'Core Crew · Barbershops', coworkers: [{ name: 'Grace', role: 'Booking desk assistant' }, { name: 'Stella', role: 'Reviews manager' }] },
            { id: 't-internal', name: 'Internal only', coworkers: [], reach: 'internal' as const },
        ],
    }
    const json = (data: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(data, { status, headers })

    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const method = init?.method ?? 'GET'
        const body = init?.body ? JSON.parse(String(init.body)) : undefined
        calls.push({ method, path: url.pathname, body, auth: new Headers(init?.headers).get('authorization'), query: url.search })

        if (url.origin === KV) return redis(body as (string | number)[])
        if (url.pathname === '/api/v1/me') {
            const bearer = new Headers(init?.headers).get('authorization')
            if (bearer !== 'Bearer person' && bearer !== 'Bearer other') return json({ error: 'Not signed in' }, 401)
            const workspace = Number(new Headers(init?.headers).get('x-workspace-id'))
            return json({ user: { id: bearer === 'Bearer other' ? 'u2' : 'u1', email: null, name: null, avatarUrl: null }, workspace: { id: workspace, name: 'The Shop', iconUrl: null, plan: 'x', subscribed: true, role: options.role ?? 'admin' } })
        }
        if (url.pathname.startsWith('/api/v1/')) {
            if (options.chatsDown) return json({ error: 'down' }, 503)
            const mine = state.waiting[(new Headers(init?.headers).get('authorization') ?? '').replace('Bearer ', '')] ?? []
            if (url.pathname === '/api/v1/inbox') return json({ items: mine.map((item, i) => ({ id: item.sessionId, sessionId: item.sessionId, sessionIds: [item.sessionId], agentId: item.agentId, agentName: 'x', status: item.status ?? (item.approvals ? 'awaiting_approval' : 'awaiting_question'), title: 't', message: null, updatedAt: `2026-12-22T1${i}:00:00Z`, count: 1 })), running: 0 })
            const [, id, what] = url.pathname.match(/^\/api\/v1\/conversations\/([^/]+)\/(messages|reply)$/) ?? []
            const at = mine.findIndex(item => item.sessionId === id)
            if (what === 'messages') return json([{ id: 'm', role: 'assistant', parts: [mine[at]?.approvals ? { type: 'tool-request_approval', toolCallId: mine[at]?.toolCallId, input: { approvals: mine[at]?.approvals } } : { type: 'tool-ask_user', toolCallId: mine[at]?.toolCallId, input: { questions: mine[at]?.questions } }] }])
            if (what === 'reply') {
                if (mine[at]?.toolCallId !== body.toolCallId) return json({ error: 'x', code: 'requestAlreadyAnswered' }, 409)
                mine.splice(at, 1)
                return json({ runId: 'r' })
            }
            const listed = url.pathname.match(/^\/api\/v1\/agents\/([^/]+)\/conversations$/)?.[1]
            if (listed) return json(state.chats.filter(chat => chat.agentId === listed && chat.updatedAt < (url.searchParams.get('before') ?? '9')).map(chat => ({ status: 'idle', kind: 'thread', ...chat, engineSessionId: 'e', source: 'dashboard', originAgentName: null })))
            const archived = url.pathname.match(/^\/api\/v1\/conversations\/([^/]+)\/archive$/)?.[1]
            if (archived) {
                if (options.archiveFails?.includes(archived)) return json({ error: 'x' }, 502)
                state.chats = state.chats.filter(chat => chat.id !== archived)
                return new Response(null, { status: 204 })
            }
            const [, kindGone, gone] = url.pathname.match(/^\/api\/v1\/(agents|vault)\/([^/]+)$/) ?? []
            if (method === 'DELETE' && kindGone) {
                if (options.refuseWrite) return json({ error: 'x', code: options.refuseWrite.reason }, options.refuseWrite.status)
                if (kindGone === 'agents') state.agents = state.agents.filter(agent => agent.id !== gone)
                else state.vault = state.vault.filter(entry => entry.id !== gone)
                return new Response(null, { status: 204 })
            }
            if (url.pathname === '/api/v1/members/invites') return options.refuseWrite ? json({ error: 'x', code: options.refuseWrite.reason }, options.refuseWrite.status) : json({ inviteUrl: 'https://secret.test/join' })
        }
        const path = url.pathname.slice(BASE.length)
        if (path === '/workspaces/7' && method === 'GET') return json({ id: 7, status: options.status ?? 'active', credit: { usedMicros: 10, leftMicros: options.leftMicros ?? 100_000_000, given: options.creditGiven ?? true } })
        if (path === '/workspaces/7' && method === 'PATCH') return json({ id: 7, name: body.name })
        if (path.startsWith('/workspaces/') && !path.startsWith('/workspaces/7')) return json({ error: 'Not found' }, 404)
        if (path === '/workspaces' && method === 'GET') return json({ data: [{ id: 6, status: 'archived', machine: 'running' }, { id: 7, status: options.status ?? 'active', machine: options.machine ?? 'running' }], nextCursor: null })
        if (path === '/workspaces/7/coworkers' && method === 'POST') {
            const failure = options.createFails?.[body.name]
            if (failure === 'lost') return json({ error: 'The engine did not answer' }, 502)
            if (failure === 'refused') return json({ error: 'no' }, 422)
            options.onCreate?.()
            if (options.create === 'timeout') throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
            if (options.create === 'refused') return json({ error: 'Box not found' }, 422)
            state.agents.push({ id: 'made', name: body.name, description: body.description, status: 'idle', space_id: body.spaceId, soul: body.soul })
            return json({ agentId: 'made', name: body.name, handle: 'made', spaceId: body.spaceId, active: options.create !== 'noSlot', connectors: [] }, 201)
        }
        if (path === '/organization/coworker-images') return options.pictures === 'down' ? json({ error: 'down' }, 502) : json({ images: options.pictures ?? [], chiefOfStaffImageUrl: null })
        if (path === '/workspaces/7/tools/list_vault') return json(options.vaultMissing ? { available: false, message: 'none' } : { available: true, entries: options.vaultCrewUnread ? state.vault.map(entry => ({ ...entry, coworkers: [] })) : state.vault, paidAccounts: (options.paidAccounts ?? []).map((account, i) => ({ id: `paid-${i}`, name: 'Paid', coworkers: [], ...account })), coworkers: options.vaultCrewUnread ? [] : state.agents.map(a => ({ id: a.id, name: a.name })), canAdd: true, isAdmin: true })
        if (path === '/workspaces/7/tools/list_skills') return options.skills?.[body.agentId] ? json({ skills: options.skills[body.agentId] }) : json({ error: 'x' }, 502)
        if (path === '/workspaces/7/tools/list_schedules') return json({ schedules: state.schedules })
        if (path === '/workspaces/7/tools/get_team_status') return json({ checkedAt: 'x', agents: state.agents.filter(agent => !body.agentId || agent.id === body.agentId).map(agent => ({ id: agent.id, name: agent.name, status: 'working', running: (state.running[agent.id] ?? []).map(runId => ({ runId, sessionId: `s-${runId}`, trigger: 'chat', startedAt: 'x', steps: 3 })), waitingOn: [], lastRun: null })) })
        if (path === '/workspaces/7/tools/cancel_run') return options.stopFails?.includes(body.runId) ? json({ error: 'x' }, 502) : json({ cancelled: true })
        if (path === '/workspaces/7/tools/upsert_trigger') return json({ slug: 'made', url: 'https://hub.test/hook/PRIVATE' })
        if (['upsert_skill', 'rename_vault_entry'].some(tool => path === `/workspaces/7/tools/${tool}`)) return json({})
        if (path === '/workspaces/7/tools/list_ai_connections') return json({ default: { connectionId: 'c1', model: 'small', connectionName: 'x' }, connections: options.connections ?? [{ id: 'c1', name: 'boss@shop.test', provider: 'claude', models: ['small', 'large'], connected: true }, { id: 'c2', name: 'Old', provider: 'openai', models: ['gpt'], connected: false }], backups: {}, routing: {} })
        if (['attach_vault_entry', 'detach_vault_entry', 'upsert_schedule', 'set_default_model'].some(tool => path === `/workspaces/7/tools/${tool}`)) {
            if (options.lateNo) {
                if (options.lateNo === 'changed') state.vault.find(entry => entry.id === body.entryId)?.coworkers.push({ id: body.agentId, name: 'x' })
                return json({ error: { code: 'refused', message: 'x' } }, 422)
            }
            return json({})
        }
        if (path === '/workspaces/7/tools/add_vault_entry') {
            if (options.addVault === 'error') return json({ error: { code: 'refused', message: `Could not reach ${body.url}` } }, 422)
            await options.onDial?.(body.url)
            const entry = { id: `v${state.vault.length + 1}-${body.name}`, kind: 'mcp', name: body.name, status: 'active', sharedWithAll: false, coworkers: body.agentIds.map((id: string) => ({ id, name: 'Chief' })) }
            state.vault.push(entry)
            if (options.addVault === 'lost') return json({ error: 'The engine did not answer' }, 502)
            return json(entry)
        }
        if (path === '/workspaces/7/tools/delete_vault_entry') {
            if (body.confirm !== true) return json({ error: 'confirm' }, 422)
            state.vault = state.vault.filter(entry => entry.id !== body.entryId)
            return json({ deleted: true, detached: [] })
        }
        if (path === '/templates' && method === 'GET')
            return json({ data: state.templates.map(t => ({ id: t.id, name: t.name, description: `${t.name} team`, coworkers: t.coworkers, sourceWorkspaceId: null, reach: { kind: t.reach ?? 'all' }, installCount: 0, capturedAt: 'x' })) })
        if (path === '/workspaces/7/boxes' && method === 'GET') return json({ boxes: state.boxes.map(b => ({ ...b, createdAt: null })) })
        if (path === '/workspaces/7/boxes' && method === 'POST') {
            if (options.dept === 'busy') return json({ error: 'Too many requests' }, 429)
            const landed = (body.names as string[]).filter(name => !options.deptFails?.includes(name)).map((name, i) => ({ id: `b${state.boxes.length + 1 + i}`, name, coworkerCount: 0 }))
            state.boxes.push(...landed)
            if (options.dept === 'lost') return json({ error: 'The engine did not answer' }, 502)
            return json({ boxes: landed.map(({ id, name }) => ({ spaceId: id, name })), ...(options.deptFails ? { failed: options.deptFails.map(name => ({ name, error: 'no' })) } : {}) }, 201)
        }
        if (path.startsWith('/workspaces/7/boxes/') && method === 'DELETE') {
            state.boxes = state.boxes.filter(box => box.id !== path.split('/').pop())
            return json({})
        }
        if (path.startsWith('/workspaces/7/boxes/') && method === 'PATCH') {
            const box = state.boxes.find(b => b.id === path.split('/').pop())
            if (box) box.name = body.name
            return json({})
        }
        if (path === '/workspaces/7/coworkers' && method === 'GET') return json({ agents: state.agents.map(a => ({ created_at: 'x', look: null, handle: a.name.toLowerCase(), ...a })) })
        if (path.startsWith('/workspaces/7/coworkers/') && method === 'GET') {
            const agent = state.agents.find(a => a.id === path.split('/').pop())
            if (!agent) return json({ error: 'Not found' }, 404)
            if (state.off.includes(agent.id)) return json({ error: { code: 'refused', reason: 'coworkerSwitchedOffByHand', message: 'x' } }, 422)
            return json({ skills: [], schedules: [], triggers: [], ...options.holds?.[agent.id], ...agent, soul: agent.soul ?? 'Be kind.', model: 'small', mcpServers: [] })
        }
        if (path.startsWith('/workspaces/7/coworkers/') && method === 'PATCH') {
            const agent = state.agents.find(a => a.id === path.split('/').pop())
            if (options.refuseWrite) return json({ error: { code: 'refused', reason: options.refuseWrite.reason, message: 'x' } }, options.refuseWrite.status)
            if (agent) Object.assign(agent, body, body.spaceId ? { space_id: body.spaceId } : {})
            return json({ ok: true })
        }
        if (path === '/workspaces/7/templates' && method === 'POST') {
            if (options.install === 'busy') return json({ error: 'Too many requests' }, 429, { 'retry-after': '30' })
            if (options.install === 'refused') return json({ error: 'Template not found' }, 404)
            const template = state.templates.find(t => t.id === body.templates[0].id)
            const ids = (template?.coworkers ?? []).map((member, i) => `new-${i}`)
            if (options.installMisses) ids.splice(ids.length - 1, 1)
            for (const [i, member] of (template?.coworkers ?? []).slice(0, ids.length).entries()) if (!state.agents.some(a => a.id === ids[i])) state.agents.push({ id: ids[i] as string, name: member.name, status: 'idle', space_id: state.boxes.find(b => b.name === body.templates[0].box)?.id })
            if (options.install === 'error') return json({ error: 'The engine did not answer' }, 502)
            if (options.install === 'timeout') throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
            return json({ installed: [{ templateId: body.templates[0].id, coworkerIds: ids, alreadyInstalled: options.install === 'already' }] })
        }
        if (path === '/workspaces/7/access' && method === 'GET') return json({ followsDefaults: true, settings: { features: { usage: options.usageFeature ?? true, createCoworkers: !options.createSwitchedOff, ...options.features } } })
        if (path === '/usage' && method === 'GET')
            return json({ workspaces: [{ workspaceId: 6, name: 'Other', usedMicros: 1, leftMicros: 1, spentPerDayMicros: 1 }, { workspaceId: 7, name: 'Ours', usedMicros: 10, leftMicros: options.leftMicros ?? 100_000_000, spentPerDayMicros: options.spentPerDayMicros ?? 1_000_000 }] })
        return json({ error: 'unexpected' }, 500)
    }) as typeof fetch

    // The Upstash REST commands Chief uses: GET, SET (with EX), EXISTS, DEL, and the limits script.
    function redis(command: (string | number)[]): Response {
        if (options.kvDown) return json({ error: 'down' }, 500)
        const [name, ...args] = command
        if (name === 'GET') return json({ result: kv.get(String(args[0]))?.value ?? null })
        if (name === 'SET') {
            if (args.includes('NX') && kv.has(String(args[0]))) return json({ result: null })
            kv.set(String(args[0]), { value: String(args[1]), ttl: args.includes('EX') ? Number(args[args.indexOf('EX') + 1]) : -1 })
            return json({ result: 'OK' })
        }
        if (name === 'EXISTS') return json({ result: kv.has(String(args[0])) ? 1 : 0 })
        if (name === 'DEL') return json({ result: kv.delete(String(args[0])) ? 1 : 0 })
        const hash = hashes.get(String(args[0])) ?? new Map<string, string>()
        if (name === 'HGET') return json({ result: hash.get(String(args[1])) ?? null })
        if (name === 'HGETALL') return json({ result: [...hash].flat() })
        if (name === 'HDEL') return json({ result: args.slice(1).filter(field => hash.delete(String(field))).length })
        if (name === 'HSET') {
            hashes.set(String(args[0]), hash.set(String(args[1]), String(args[2])))
            return json({ result: 1 })
        }
        if (name === 'EXPIRE') return json({ result: 1 })
        if (name === 'EVAL' && String(args[0]).includes("'HGET'")) {
            const [, , key, id, before, after] = args.map(String)
            const kept = hashes.get(key as string)
            if (kept?.get(id as string) !== before) return json({ result: 0 })
            kept.set(id as string, after as string)
            return json({ result: 1 })
        }
        if (name === 'EVAL') {
            // The limits script: INCR each key, set its TTL when new or missing, answer the counts.
            const keyCount = Number(args[1])
            const keys = args.slice(2, 2 + keyCount).map(String)
            const rest = args.slice(2 + keyCount).map(Number)
            const increments = rest.slice(0, keyCount)
            const ttls = rest.slice(keyCount)
            return json({
                result: keys.map((key, i) => {
                    const entry = kv.get(key) ?? { value: '0', ttl: -1 }
                    const value = Number(entry.value) + (increments[i] ?? 1)
                    kv.set(key, { value: String(value), ttl: entry.ttl === -1 ? (ttls[i] ?? -1) : entry.ttl })
                    return value
                }),
            })
        }
        return json({ error: `unknown command ${String(name)}` }, 500)
    }

    return { send, calls, kv, hashes, state }
}

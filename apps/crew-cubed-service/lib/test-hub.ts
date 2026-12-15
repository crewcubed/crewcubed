// A fake hub organization API and Upstash store for Chief's tests (chief-tools.test.ts, mcp.test.ts).
// router.test.ts keeps its own fake for the phone's door.
export const HUB = 'https://hub.test'
export const KV = 'https://kv.test'
const BASE = '/api/organization/v1'

export type FakeBox = { id: string; name: string; coworkerCount: number }
export type FakeAgent = { id: string; name: string; description?: string; status?: string; space_id?: string; handle?: string; look?: unknown; soul?: string }
export type FakeTemplate = { id: string; name: string; coworkers: { name: string; role: string }[]; reach?: 'all' | 'internal' }

export type FakeHubOptions = {
    status?: string
    creditGiven?: boolean
    leftMicros?: number
    spentPerDayMicros?: number
    usageFeature?: boolean
    templates?: FakeTemplate[]
    boxes?: FakeBox[]
    agents?: FakeAgent[]
    // What installTemplates does: answer, answer with alreadyInstalled, hang past the timeout, or fail.
    install?: 'ok' | 'already' | 'error' | 'busy' | 'timeout' | 'refused'
    // How many times each switch-off fails before it works (Infinity: never works).
    switchOffFailures?: number
    kvDown?: boolean
}

export type HubCall = { method: string; path: string; body?: unknown; auth: string | null; query: string }

export function fakeHub(options: FakeHubOptions = {}) {
    const calls: HubCall[] = []
    const kv = new Map<string, { value: string; ttl: number }>()
    const failures = new Map<string, number>()
    const state = {
        boxes: [...(options.boxes ?? [{ id: 'b1', name: 'Crew HQ', coworkerCount: 1 }, { id: 'b2', name: 'Front Desk', coworkerCount: 0 }])],
        agents: [...(options.agents ?? [{ id: 'chief', name: 'Chief', description: 'Lead', status: 'idle', space_id: 'b1', handle: 'chief', soul: 'secret soul' }])],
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
        const path = url.pathname.slice(BASE.length)
        if (path === '/workspaces/7' && method === 'GET') return json({ id: 7, status: options.status ?? 'active', credit: { usedMicros: 10, leftMicros: options.leftMicros ?? 100_000_000, given: options.creditGiven ?? true } })
        if (path.startsWith('/workspaces/') && !path.startsWith('/workspaces/7')) return json({ error: 'Not found' }, 404)
        if (path === '/templates' && method === 'GET')
            return json({ data: state.templates.map(t => ({ id: t.id, name: t.name, description: `${t.name} team`, coworkers: t.coworkers, sourceWorkspaceId: null, reach: { kind: t.reach ?? 'all' }, installCount: 0, capturedAt: 'x' })) })
        if (path === '/workspaces/7/boxes' && method === 'GET') return json({ boxes: state.boxes.map(b => ({ ...b, createdAt: null })) })
        if (path === '/workspaces/7/boxes' && method === 'POST') {
            state.boxes.push({ id: `b${state.boxes.length + 1}`, name: body.names[0], coworkerCount: 0 })
            return json({}, 201)
        }
        if (path.startsWith('/workspaces/7/boxes/') && method === 'PATCH') {
            const box = state.boxes.find(b => b.id === path.split('/').pop())
            if (box) box.name = body.name
            return json({})
        }
        if (path === '/workspaces/7/coworkers' && method === 'GET') return json({ agents: state.agents.map(a => ({ created_at: 'x', look: null, handle: a.name.toLowerCase(), ...a })) })
        if (path.startsWith('/workspaces/7/coworkers/') && method === 'PATCH') {
            const id = path.split('/').pop() as string
            const failed = failures.get(id) ?? 0
            if (failed < (options.switchOffFailures ?? 0)) {
                failures.set(id, failed + 1)
                return json({ error: 'down' }, 500)
            }
            return json({ ok: true })
        }
        if (path === '/workspaces/7/templates' && method === 'POST') {
            if (options.install === 'busy') return json({ error: 'Too many requests' }, 429, { 'retry-after': '30' })
            if (options.install === 'refused') return json({ error: 'Template not found' }, 404)
            const template = state.templates.find(t => t.id === body.templates[0].id)
            const ids = (template?.coworkers ?? []).map((member, i) => `new-${i}`)
            for (const [i, member] of (template?.coworkers ?? []).entries()) if (!state.agents.some(a => a.id === ids[i])) state.agents.push({ id: ids[i] as string, name: member.name, status: 'idle', space_id: state.boxes.find(b => b.name === body.templates[0].box)?.id })
            if (options.install === 'error') return json({ error: 'The engine did not answer' }, 502)
            if (options.install === 'timeout') throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
            return json({ installed: [{ templateId: body.templates[0].id, coworkerIds: ids, alreadyInstalled: options.install === 'already' }] })
        }
        if (path === '/workspaces/7/access' && method === 'GET') return json({ followsDefaults: true, settings: { features: { usage: options.usageFeature ?? true } } })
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
            kv.set(String(args[0]), { value: String(args[1]), ttl: args[2] === 'EX' ? Number(args[3]) : -1 })
            return json({ result: 'OK' })
        }
        if (name === 'EXISTS') return json({ result: kv.has(String(args[0])) ? 1 : 0 })
        if (name === 'DEL') return json({ result: kv.delete(String(args[0])) ? 1 : 0 })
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

    return { send, calls, kv, state }
}

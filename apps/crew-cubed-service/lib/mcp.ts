// The door Chief's tools come through: POST /mcp/v1/<token>, a stateless JSON-RPC 2.0 MCP server written
// by hand like the hub's own (apps/ui/lib/mcp/hub-rpc.ts). The token names one workspace; nothing in a
// request can name another (docs/crew-cubed/chief-powers.md, section 4).
import { homeWords } from '@rerun/contracts'
import { z } from 'zod'

import { hasCrewTools, hasNextTools, linkedChiefId, tokenIsLive, tokenKey, voidBefore } from './chief-link.js'
import { CHIEF_TEXTS, ChiefRefusal, refusalOf } from './chief-errors.js'
import { countToolCall, hubBudget } from './chief-limits.js'
import { askFor, outcomes, outcomeWithin, type RequestStore } from './chief-requests.js'
import { runTool, toolList, WRITING_TOOLS, type ChiefContext, type Reach, type ToolAnswer } from './chief-tools.js'
import { namesIn, sayAtHome } from './home-says.js'
import { chiefClient, type HubConfig } from './hub.js'
import { activeWorkspace } from './identity.js'
import { StoreDown, upstash, type Redis } from './redis.js'
import { serviceOriginOf, type ServiceEnv } from './router.js'
import { kindOf } from './workspace-kind.js'

export type ChiefEnv = ServiceEnv & { ORG_KEY_CHIEF?: string; CHIEF_MCP_PAUSED?: string }

// The engine drops a tool call at 60 seconds, and Vercel this function: counted from when the call came in.
const HOLD_MS = 45_000
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05', '2024-10-07']
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/
const SERVER_INFO = { name: 'crew-cubed', version: '1.0.0' }

const tokenRecord = z.object({ workspaceId: z.number().int().positive() })

export { tokenKey }

// Vercel may hand the function the rewritten address (`/api/mcp?token=…`) or the one asked for.
export function tokenOf(url: URL): string | null {
    if (url.pathname === '/api/mcp') return url.searchParams.get('token')
    return url.pathname.match(/^\/mcp\/v1\/([^/]+)\/?$/)?.[1] ?? null
}

const reachOf = (env: ChiefEnv, workspaceId: number | null): Reach => ({ crew: workspaceId !== null && hasCrewTools(env, workspaceId), next: workspaceId !== null && hasNextTools(env, workspaceId) })

const rpc = (id: unknown, body: { result: unknown } | { error: { code: number; message: string } }) => Response.json({ jsonrpc: '2.0', id, ...body })
const notFound = () => new Response('Not found', { status: 404 })
const toolText = (id: unknown, text: string, data?: unknown) => rpc(id, { result: { content: [{ type: 'text', text }], ...(data === undefined ? {} : { structuredContent: data }) } })
// The engine keeps only the text of a tool result and drops `isError`: a refusal must read as one.
const toolRefusal = (id: unknown, message: string) => rpc(id, { result: { content: [{ type: 'text', text: JSON.stringify({ error: message }) }], isError: true } })

export async function handleMcp(req: Request, env: ChiefEnv, send: typeof fetch = fetch, now: () => Date = () => new Date(), sleep: (ms: number) => Promise<void> = wait): Promise<Response> {
    const arrived = now().getTime()
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } })
    const token = tokenOf(new URL(req.url))
    if (!token || !TOKEN_SHAPE.test(token)) return notFound()

    const paused = env.CHIEF_MCP_PAUSED === 'on' || !env.ORG_KEY_CHIEF || !env.HUB_ORIGIN || !env.KV_REST_API_URL || !env.KV_REST_API_TOKEN
    const redis: Redis | null = paused ? null : upstash({ url: env.KV_REST_API_URL as string, token: env.KV_REST_API_TOKEN as string, fetch: send })

    let message: unknown
    try {
        message = await req.json()
    } catch {
        return rpc(null, { error: { code: -32700, message: 'Parse error' } })
    }
    if (Array.isArray(message) || !message || typeof message !== 'object') return rpc(null, { error: { code: -32600, message: 'Send one request at a time.' } })
    const { id = null, method, params } = message as { id?: unknown; method?: unknown; params?: Record<string, unknown> }

    // Which workspace: only from the token's record. Paused, the door answers without looking.
    let workspaceId: number | null = null
    // Butler's workspace: the same tools, in the words of a home.
    let personal = false
    if (redis) {
        try {
            const record = tokenRecord.safeParse(parseJson(await redis(['GET', tokenKey(token)])))
            if (!record.success || !(await tokenIsLive(redis, record.data.workspaceId, token))) return notFound()
            workspaceId = record.data.workspaceId
            personal = (await kindOf(redis, workspaceId)) === 'personal'
        } catch (err) {
            if (err instanceof StoreDown) return rpc(id, { error: { code: -32603, message: CHIEF_TEXTS.storeDown } })
            throw err
        }
    }

    if (typeof method === 'string' && method.startsWith('notifications/')) return new Response(null, { status: 202 })
    if (method === 'initialize') {
        const requested = params?.protocolVersion
        return rpc(id, { result: { protocolVersion: typeof requested === 'string' && SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : SUPPORTED_PROTOCOL_VERSIONS[0], capabilities: { tools: {} }, serverInfo: SERVER_INFO } })
    }
    if (method === 'ping') return rpc(id, { result: {} })
    if (method === 'tools/list') return rpc(id, { result: { tools: toolList(reachOf(env, workspaceId), personal) } })
    if (method !== 'tools/call') return rpc(id, { error: { code: -32601, message: 'Method not found' } })

    const name = typeof params?.name === 'string' ? params.name : ''
    const args = params?.arguments ?? {}
    const started = Date.now()
    const servicePaused = env.SERVICE_PAUSED ?? 'off'
    const log = (code: string) =>
        console.info(JSON.stringify({ chief: 'tool', ws: workspaceId, tool: name, args: args && typeof args === 'object' ? Object.keys(args) : [], code, ms: Date.now() - started, tok: tokenKey(token).slice(12, 20) }))

    try {
        if (!redis || workspaceId === null || servicePaused === 'all' || (servicePaused === 'writes' && WRITING_TOOLS.has(name))) throw new ChiefRefusal('paused')
        await countToolCall(redis, workspaceId, now())
        const config: HubConfig = { origin: env.HUB_ORIGIN as string, orgKey: env.ORG_KEY_CHIEF as string, fetch: send }
        const org = chiefClient(config)
        const reserve = hubBudget(redis, workspaceId, now)
        await reserve(1)
        const ws = workspaceId
        const reach = reachOf(env, ws)
        const store: RequestStore = { redis, workspaceId: ws, nowSeconds: () => Math.floor(now().getTime() / 1000), voidBefore: voidBefore(env) }
        const chiefId = await linkedChiefId(redis, ws)
        const ctx: ChiefContext = {
            org,
            workspaceId: ws,
            workspace: await activeWorkspace(org, ws),
            reserve,
            ask: async (kind, input) => outcomeWithin(store, await askFor(store, { org, workspaceId: ws, crewTools: reach.crew, nextTools: reach.next, chiefId, reserve, personal }, kind, input), arrived + HOLD_MS, () => now().getTime(), sleep),
            outcomes: () => outcomes(store),
            serviceOrigin: serviceOriginOf(env),
            personal,
        }
        const answer = await runTool(ctx, name, args, reach)
        log('ok')
        return toolText(id, personal ? answerAtHome(answer) : answer.text, answer.data)
    } catch (err) {
        const refusal = refusalOf(err)
        if (refusal.code === 'failed') console.error(JSON.stringify({ chief: 'unexpected', ws: workspaceId, tool: name, error: err instanceof Error ? err.name : 'unknown' }))
        log(refusal.code)
        return toolRefusal(id, personal ? sayAtHome(refusal.message, namesIn(args)) : refusal.message)
    }
}

// The sentence above the data. What became of a request was said in the words of a home when it was filed.
function answerAtHome({ text, data }: ToolAnswer): string {
    if (data && typeof data === 'object' && 'request' in data) return text
    const [sentence = '', ...rest] = text.split('\n')
    return [homeWords(sentence), ...rest].join('\n')
}

function parseJson(raw: unknown): unknown {
    if (typeof raw !== 'string') return null
    try {
        return JSON.parse(raw)
    } catch {
        return null
    }
}

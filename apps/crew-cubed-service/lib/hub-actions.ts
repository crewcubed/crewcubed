// [CREW-CUBED] The one place the service calls a server action of the hub's web app (Jason, 2026-12-15,
// docs/crew-cubed/connect-apps.md). Rerun gives no API route for these, and its phone route is closed on our
// host. A server action is not a contract: Next.js names it with a hash salted per build, so the service finds
// the id in the hub's public scripts, where the web app's own buttons reference it by name, and reads the
// answer from the RSC stream. Every way this can break ends in `hubChanged`, logged loudly, never in a guess.
//
// The call carries the person's own session (`Authorization`, `x-workspace-id`), which the hub's server
// session reads exactly as it does for its API routes (apps/ui/supabase/server.ts): the action checks the
// person's access itself.
import { CREW_CUBED_SERVICE_HEADERS } from '@rerun/contracts'

import { ServiceError } from './errors.js'

// The actions the service may call, with the Rerun source that defines them, checked by hub-actions.test.ts.
export const HUB_ACTIONS = {
    markServiceAuthorized: { name: 'markServiceAuthorizedAction', source: 'apps/ui/app/api/_actions/services.actions.ts' },
    markVaultEntryAuthorized: { name: 'markVaultEntryAuthorizedAction', source: 'apps/ui/app/api/_actions/vault.actions.ts' },
    getServiceDetails: { name: 'getServiceDetailsAction', source: 'apps/ui/app/api/_actions/services.actions.ts' },
    createAgentShare: { name: 'createAgentShareAction', source: 'apps/ui/app/api/_actions/agent-share.actions.ts' },
    getSharedAgent: { name: 'getSharedAgentAction', source: 'apps/ui/app/api/_actions/agent-share.actions.ts' },
    installSharedAgent: { name: 'installSharedAgentAction', source: 'apps/ui/app/api/_actions/agent-share.actions.ts' },
    listAgentShares: { name: 'listAgentSharesAction', source: 'apps/ui/app/api/_actions/agent-share.actions.ts' },
    uploadCoworkerImage: { name: 'uploadCoworkerImageAction', source: 'apps/ui/app/api/_actions/coworker-image.actions.ts' },
    wearCoworkerImage: { name: 'wearCoworkerImageAction', source: 'apps/ui/app/api/_actions/coworker-image.actions.ts' },
    updateWorkspace: { name: 'updateWorkspaceAction', source: 'apps/ui/app/api/_actions/workspace.actions.ts' },
    revokeAgentShare: { name: 'revokeAgentShareAction', source: 'apps/ui/app/api/_actions/agent-share.actions.ts' },
} as const
export type HubActionName = keyof typeof HUB_ACTIONS

// Without `token` the call carries no session: only an action that reads none (a share link's card) answers it.
export type HubActionSession = { origin: string; send: typeof fetch; token?: string; workspaceId?: number }

const ID_TTL_MS = 10 * 60_000
const DISCOVERY_PAGE = '/'
const MAX_SCRIPTS = 200
const TIMEOUT_MS = 10_000

const ids = new Map<string, { id: string; at: number }>()

export function hubChanged(detail: string): ServiceError {
    console.error(`[crew-cubed-service] HUB ACTION CHANGED: ${detail}. Rerun's web app no longer matches lib/hub-actions.ts.`)
    return new ServiceError('hubChanged', 'Crew Cubed needs an update to finish connecting this app. Tell Crew Cubed support.')
}

type ActionArg = string | number | boolean | null | readonly ActionArg[] | { readonly [key: string]: ActionArg }
// A form is only ever an argument of its own, never inside another one.
type ActionArgs = readonly (ActionArg | FormData)[]

export async function callHubAction(session: HubActionSession, action: HubActionName, args: ActionArgs, { timeoutMs = TIMEOUT_MS }: { timeoutMs?: number } = {}): Promise<unknown> {
    const { name } = HUB_ACTIONS[action]
    const first = await post(session, await actionId(session, name), args, timeoutMs)
    if (first !== NOT_FOUND) return first
    // A deploy of the hub renames every action: find it again once.
    ids.delete(cacheKey(session.origin, name))
    const second = await post(session, await actionId(session, name), args, timeoutMs)
    if (second === NOT_FOUND) throw hubChanged(`${name} is listed in the hub's scripts but the hub does not know it`)
    return second
}

const NOT_FOUND = Symbol('not found')
const cacheKey = (origin: string, name: string) => `${origin} ${name}`

async function actionId(session: HubActionSession, name: string): Promise<string> {
    const cached = ids.get(cacheKey(session.origin, name))
    if (cached && Date.now() - cached.at < ID_TTL_MS) return cached.id
    const id = await discoverActionId(session.origin, name, session.send)
    ids.set(cacheKey(session.origin, name), { id, at: Date.now() })
    return id
}

export async function discoverActionId(origin: string, name: string, send: typeof fetch = fetch): Promise<string> {
    const page = await send(new URL(DISCOVERY_PAGE, origin), { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!page.ok) throw new ServiceError('hubUnavailable', 'Crew Cubed could not reach your workspace. Try again in a moment.')
    const scripts = [...new Set((await page.text()).match(/\/_next\/static\/[^"'\s<>]+\.js/g) ?? [])].slice(0, MAX_SCRIPTS)
    if (scripts.length === 0) throw hubChanged('the hub page lists no scripts')
    const found = await Promise.all(
        scripts.map(async script => {
            const res = await send(new URL(script, origin), { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null)
            return res?.ok ? actionIdIn(await res.text(), name) : null
        }),
    )
    const distinct = [...new Set(found.filter((id): id is string => id !== null))]
    if (distinct.length !== 1) throw hubChanged(distinct.length === 0 ? `${name} is in none of the hub's scripts` : `${name} has ${distinct.length} ids in the hub's scripts`)
    return distinct[0] as string
}

// The web app's reference to a server action, as Next.js 16 compiles it:
// createServerReference)("605109…",p.callServer,void 0,p.findSourceMapURL,"markServiceAuthorizedAction")
export function actionIdIn(script: string, name: string): string | null {
    const quoted = JSON.stringify(name)
    const pattern = new RegExp(`createServerReference\\)\\("([0-9a-f]{40,})"[^()]*?,${quoted.replace(/[$]/g, '\\$')}\\)`)
    return script.match(pattern)?.[1] ?? null
}

async function post(session: HubActionSession, id: string, args: ActionArgs, timeoutMs: number): Promise<unknown> {
    const body = encodeArgs(args)
    const res = await session.send(new URL(DISCOVERY_PAGE, session.origin), {
        method: 'POST',
        headers: {
            'next-action': id,
            accept: 'text/x-component',
            ...(typeof body === 'string' && { 'content-type': 'text/plain;charset=UTF-8' }),
            origin: new URL(session.origin).origin,
            ...(session.token && { authorization: `Bearer ${session.token}` }),
            ...(session.workspaceId !== undefined && { [CREW_CUBED_SERVICE_HEADERS.workspace]: String(session.workspaceId) }),
        },
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
    })
    if (res.headers.get('x-nextjs-action-not-found') === '1') return NOT_FOUND
    if (res.status === 401 || res.status === 403) throw new ServiceError('unauthenticated', 'Sign in again to continue.')
    if (!res.ok) throw new ServiceError('hubUnavailable', 'Crew Cubed could not reach your workspace. Try again in a moment.')
    if (!(res.headers.get('content-type') ?? '').includes('text/x-component')) throw hubChanged(`the action answered ${res.headers.get('content-type') ?? 'no content type'}`)
    return actionResultOf(await res.text())
}

// React's encodeReply. Plain values: a JSON array, every string's leading `$` escaped as `$$`. With a form among them
// it is multipart: the array in the field `0`, where a form is `$K<n>`, and the form's own fields as `_<n>_<name>`.
export function encodeArgs(args: ActionArgs): string | FormData {
    if (!args.some(arg => arg instanceof FormData)) return JSON.stringify((args as readonly ActionArg[]).map(escapeArg))
    const body = new FormData()
    let forms = 0
    const values = args.map(arg => {
        if (!(arg instanceof FormData)) return escapeArg(arg as ActionArg)
        const id = (++forms).toString(16)
        arg.forEach((value, name) => body.append(`_${id}_${name}`, value))
        return `$K${id}`
    })
    body.append('0', JSON.stringify(values))
    return body
}

function escapeArg(arg: ActionArg): ActionArg {
    if (typeof arg === 'string') return arg.startsWith('$') ? `$${arg}` : arg
    if (Array.isArray(arg)) return arg.map(escapeArg)
    if (arg && typeof arg === 'object') return Object.fromEntries(Object.entries(arg).map(([key, value]) => [key, escapeArg(value as ActionArg)]))
    return arg
}

// The action's answer in the RSC stream: row 0 holds `{a: "$@<row>"}`, and that row holds the value.
export function actionResultOf(stream: string): unknown {
    const rows = new Map<string, string>()
    for (const line of stream.split('\n')) {
        const row = line.match(/^([0-9a-f]+):(.*)$/)
        if (row) rows.set(row[1] as string, row[2] as string)
    }
    const root = parseRow(rows.get('0'))
    const ref = root && typeof root === 'object' && 'a' in root ? (root as { a: unknown }).a : undefined
    const at = typeof ref === 'string' ? ref.match(/^\$@([0-9a-f]+)$/)?.[1] : undefined
    if (!at || !rows.has(at)) throw hubChanged('the action answered in a shape the service does not read')
    return parseRow(rows.get(at))
}

function parseRow(row: string | undefined): unknown {
    if (row === undefined) return undefined
    try {
        return JSON.parse(row)
    } catch {
        throw hubChanged('the action answered a row that is not JSON')
    }
}

export const forgetHubActionIds = (): void => ids.clear()

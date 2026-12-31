// The only code that holds the organization keys. Every call is an operation of the hub's organization
// API. The app's endpoints may reach only APP_OPERATIONS with ORG_KEY_APP; Chief's tools only
// CHIEF_OPERATIONS with ORG_KEY_CHIEF (docs/crew-cubed/chief-powers.md, section 4).
import { ORGANIZATION_API_BASE, organizationApi } from '@rerun/contracts'

import { ServiceError } from './errors.js'

export type OrgOperation = keyof typeof organizationApi

export const APP_OPERATIONS = ['getWorkspace', 'listWorkspaces', 'listTemplates', 'installTemplates', 'listBoxes', 'createBoxes', 'renameBox', 'deleteBox', 'updateCoworker', 'createTemplate', 'listTeam', 'listCoworkerImages', 'listCoworkers', 'listBoxMembers', 'getCoworker', 'runWorkspaceTool', 'updateWorkspace', 'listWorkspaceMembers', 'setBoxMemberAccess', 'addWorkspaceMember'] as const satisfies readonly OrgOperation[]
export type AppOperation = (typeof APP_OPERATIONS)[number]

// Reads only: what Chief wants changed is a request an admin answers (docs/crew-cubed/designs/chief-approvals.md).
// `runWorkspaceTool` reaches any tool of the hub by its name, so Chief's is held to CHIEF_WORKSPACE_TOOLS.
export const CHIEF_OPERATIONS = ['listTemplates', 'listBoxes', 'listCoworkers', 'getCoworker', 'listCoworkerImages', 'runWorkspaceTool', 'getWorkspace', 'getWorkspaceAccess', 'getUsage'] as const satisfies readonly OrgOperation[]
export type ChiefOperation = (typeof CHIEF_OPERATIONS)[number]
const CHIEF_WORKSPACE_TOOLS: readonly string[] = ['list_vault', 'list_schedules', 'list_ai_connections', 'get_team_status', 'list_skills']

// The writes behind an admin's Approve. Only the approve route (lib/router.ts) builds this client.
// `deleteBox` is the one delete, of an empty Dept., after a second card; the other deletes go out as the admin (lib/person.ts).
// Workspace tools are held to APPROVED_WORKSPACE_TOOLS, by name.
export const APPROVED_OPERATIONS = ['installTemplates', 'createBoxes', 'renameBox', 'deleteBox', 'createCoworker', 'updateCoworker', 'runWorkspaceTool'] as const satisfies readonly OrgOperation[]
export type ApprovedOperation = (typeof APPROVED_OPERATIONS)[number]
const APPROVED_WORKSPACE_TOOLS: readonly string[] = ['attach_vault_entry', 'detach_vault_entry', 'rename_vault_entry', 'upsert_schedule', 'upsert_trigger', 'upsert_skill', 'cancel_run', 'set_default_model']

// The billing path's owner key (docs/crew-cubed/upgrades.md) reaches only these: the machine's size and
// the credit moved from the organization's reserve to a workspace, and `listCoworkers` with `runWorkspaceTool`,
// used only by lib/upgrade-care.ts to find Chief in Jason's workspace and ask him to notify Jason.
export const BILLING_OPERATIONS = ['resizeWorkspace', 'getCredit', 'allocateCredit', 'takeBackCredit', 'listCoworkers', 'runWorkspaceTool'] as const satisfies readonly OrgOperation[]
export type BillingOperation = (typeof BILLING_OPERATIONS)[number]

// A new customer's workspace (lib/signup.ts), with the app key: these never reach a phone's request.
export const SIGN_UP_OPERATIONS = ['createWorkspace', 'getWorkspace', 'listWorkspaces', 'listCoworkerImages', 'listBoxes', 'createBoxes', 'listCoworkers', 'createCoworker', 'runWorkspaceTool', 'addWorkspaceMember'] as const satisfies readonly OrgOperation[]
export type SignUpOperation = (typeof SIGN_UP_OPERATIONS)[number]
const SIGN_UP_WORKSPACE_TOOLS: readonly string[] = ['list_schedules', 'upsert_schedule', 'send_message']

// A plan that ended closes its workspaces, and one paid after all opens them (lib/plan-end.ts), with the app key. No delete.
export const CLOSING_OPERATIONS = ['getWorkspace', 'archiveWorkspace', 'restoreWorkspace'] as const satisfies readonly OrgOperation[]
export type ClosingOperation = (typeof CLOSING_OPERATIONS)[number]

export type HubConfig = { origin: string; orgKey: string; fetch?: typeof fetch }

export type CallInput = { params?: Record<string, string | number>; query?: Record<string, string>; body?: unknown; timeoutMs?: number }

export type OrgCall<Op extends OrgOperation = AppOperation> = (operation: Op, input?: CallInput) => Promise<unknown>
export type ChiefCall = (operation: ChiefOperation, input?: CallInput) => Promise<unknown>
export type ApprovedCall = OrgCall<ApprovedOperation>

const DEFAULT_TIMEOUT_MS = 20_000

export function orgClient(config: HubConfig): OrgCall
export function orgClient<Op extends OrgOperation>(config: HubConfig, allowed: readonly Op[]): OrgCall<Op>
export function orgClient(config: HubConfig, allowed: readonly OrgOperation[] = APP_OPERATIONS): OrgCall<OrgOperation> {
    return client(config, allowed)
}

export const chiefClient = (config: HubConfig): ChiefCall => heldToTools(client(config, CHIEF_OPERATIONS), CHIEF_WORKSPACE_TOOLS)
export const approvedClient = (config: HubConfig): ApprovedCall => heldToTools(client(config, APPROVED_OPERATIONS), APPROVED_WORKSPACE_TOOLS)
export const signUpClient = (config: HubConfig): OrgCall<SignUpOperation> => heldToTools(client(config, SIGN_UP_OPERATIONS), SIGN_UP_WORKSPACE_TOOLS)

const heldToTools =
    <Op extends OrgOperation>(call: OrgCall<Op>, tools: readonly string[]): OrgCall<Op> =>
    async (operation, input) => {
        if (operation === 'runWorkspaceTool' && !tools.includes(String(input?.params?.tool))) throw new Error(`Workspace tool not allowed: ${String(input?.params?.tool)}`)
        return call(operation, input)
    }

function client<Op extends OrgOperation>(config: HubConfig, allowed: readonly Op[]): (operation: Op, input?: CallInput) => Promise<unknown> {
    return async (operation, input = {}) => {
        if (!(allowed as readonly string[]).includes(operation)) throw new Error(`Operation not allowed: ${operation}`)
        return send(config, organizationApi[operation] as { method: string; path: string }, input)
    }
}

async function send(config: HubConfig, op: { method: string; path: string }, input: CallInput): Promise<unknown> {
    const path = op.path.replace(/\{(\w+)\}/g, (_, name: string) => {
        const value = input.params?.[name]
        if (value === undefined) throw new Error(`Missing ${name}`)
        return encodeURIComponent(String(value))
    })
    const url = new URL(path.startsWith(ORGANIZATION_API_BASE) ? path : `${ORGANIZATION_API_BASE}${path}`, config.origin)
    for (const [name, value] of Object.entries(input.query ?? {})) url.searchParams.set(name, value)
    const res = await (config.fetch ?? fetch)(url, {
        method: op.method,
        headers: { authorization: `Bearer ${config.orgKey}`, ...(input.body === undefined ? {} : { 'content-type': 'application/json' }) },
        body: input.body === undefined ? undefined : JSON.stringify(input.body),
        signal: AbortSignal.timeout(input.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    })
    if (res.status === 204) return undefined
    const data: unknown = await res.json().catch(() => null)
    if (res.ok) return data
    if (res.status === 404) throw new HubNotFound(data)
    if (res.status === 429) throw new HubBusy(Number(res.headers.get('retry-after')) || null)
    if (hubReason(data) === 'machineDataTooBig') throw new ServiceError('machineTooFull', 'Your workspace holds too much to fit on the smaller machine. Free some space first, then try again.')
    throw new HubFailed(res.status, hubReason(data), hubMessage(data) ?? 'Crew Cubed could not reach your workspace. Try again in a moment.')
}

// The hub answered with an error: still `hubUnavailable` to the phone, with the status for Chief, who needs
// to know whether an install may have gone half through (5xx) or was refused (4xx), and the hub's reason
// (`noFreeCoworkerSlot`, …) for the phone's on/off switch.
export class HubFailed extends ServiceError {
    constructor(
        readonly status: number,
        readonly reason: string | undefined,
        message: string,
    ) {
        super('hubUnavailable', message)
    }
}

// The hub refused for its rate limit; `retryAfter` in seconds when it said.
export class HubBusy extends Error {
    constructor(readonly retryAfter: number | null) {
        super('Busy')
    }
}

export function hubReason(data: unknown): string | undefined {
    const error = data && typeof data === 'object' && 'error' in data ? (data as { error: unknown }).error : null
    return error && typeof error === 'object' && 'reason' in error && typeof error.reason === 'string' ? error.reason : undefined
}

export class HubNotFound extends Error {
    constructor(readonly answer: unknown) {
        super('Not found')
    }
}

export function hubMessage(data: unknown): string | undefined {
    if (data && typeof data === 'object' && 'error' in data) {
        const error = (data as { error: unknown }).error
        if (typeof error === 'string') return error
        if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message
    }
    return undefined
}

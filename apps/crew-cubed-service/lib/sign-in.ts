// [CREW-CUBED] Connecting an app from the phone (docs/crew-cubed/connect-apps.md). The hub's phone sign-in
// route is closed on our host, so the service tells the phone which server to sign in to through the hub's
// web MCP sign-in, and lends a paid app's account, which the phone cannot list on its own.
import { CREW_CUBED_LENDABLE_PAID_APPS, CREW_CUBED_SERVICE_HEADERS, installedServiceSchema, lendAccountSchema, mobileApi, type SignInTarget } from '@rerun/contracts'
import { z } from 'zod'

import { ServiceError } from './errors.js'
import { parse } from './handlers.js'
import { HubNotFound, type OrgCall } from './hub.js'
import { callHubAction, hubChanged } from './hub-actions.js'
import type { Caller } from './identity.js'

export type HubSession = { origin: string; token: string; send: typeof fetch }

const coworkerServers = z.object({ mcpServers: z.array(z.object({ name: z.string(), url: z.string().optional() })).catch([]) })
const coworkerList = z.object({ agents: z.array(z.object({ id: z.string(), space_id: z.string().nullable().optional() })) })
const boxMembers = z.object({ members: z.array(z.object({ userId: z.string(), access: z.string() })) })
const paidAccounts = z.object({
    available: z.boolean(),
    paidAccounts: z.array(z.object({ id: z.string(), slug: z.string(), name: z.string(), account: z.string().optional(), status: z.string(), coworkers: z.array(z.object({ id: z.string() })) })).catch([]),
})

export async function signInTarget(org: OrgCall, caller: Caller, hub: HubSession, crewMemberId: string, key: string): Promise<SignInTarget> {
    const entry = await waitingEntry(caller, hub, crewMemberId, key)
    await requireManage(org, caller, crewMemberId)
    const paidApp = CREW_CUBED_LENDABLE_PAID_APPS[entry.slug]
    if (paidApp) return { kind: 'app', accounts: await lendableAccounts(org, caller, crewMemberId, paidApp) }
    const waiting = await waitingSignInOnHub(caller, hub, crewMemberId, key)
    if (waiting) return { kind: 'oauth', serverName: waiting.serverName, mcpUrl: waiting.url }

    const coworker = coworkerServers.safeParse(await coworkerAnswer(org, caller, crewMemberId))
    const signInable = (coworker.success ? coworker.data.mcpServers : []).filter(server => entry.toolNames.includes(server.name) && /^https?:\/\//.test(server.url ?? ''))
    const [server, ...others] = signInable
    // A `${VAR}` left in the address is a secret the engine fills in: only the engine can reach that server.
    if (!server?.url || others.length > 0 || server.url.includes('${')) throw new ServiceError('signInUnknown', `${entry.name} can't be connected from the app yet. Tell Crew Cubed support.`)
    return { kind: 'oauth', serverName: server.name, mcpUrl: server.url }
}

const waitingSignIn = z.object({ oauth: z.object({ serverName: z.string().min(1), url: z.string().regex(/^https?:\/\//) }) })

// The sign-in the hub holds for the app, as the web app's Connect button reads it (ElevenLabs, whose server the
// coworker's list cannot name, 2026-12-19). A hub that no longer answers so leaves the guess below to try.
async function waitingSignInOnHub(caller: Caller, hub: HubSession, crewMemberId: string, key: string): Promise<{ serverName: string; url: string } | null> {
    try {
        const answer = waitingSignIn.safeParse(await callHubAction({ origin: hub.origin, token: hub.token, workspaceId: caller.workspaceId, send: hub.send }, 'getServiceDetails', [crewMemberId, key]))
        return answer.success && !answer.data.oauth.url.includes('${') ? answer.data.oauth : null
    } catch {
        return null
    }
}

// After the phone's sheet signed in to the app's server: the hub stored the token but marks the app connected
// only from its web app, so the service runs that same action as the person (lib/hub-actions.ts).
export async function markSignedIn(org: OrgCall, caller: Caller, hub: HubSession, crewMemberId: string, key: string): Promise<void> {
    const entry = await waitingEntry(caller, hub, crewMemberId, key)
    if (CREW_CUBED_LENDABLE_PAID_APPS[entry.slug]) throw new ServiceError('notWaitingOnSignIn', 'This app is not waiting to be connected.')
    await requireManage(org, caller, crewMemberId)
    const answer = await callHubAction({ origin: hub.origin, token: hub.token, workspaceId: caller.workspaceId, send: hub.send }, 'markServiceAuthorized', [crewMemberId, key])
    if (!answer || typeof answer !== 'object' || typeof (answer as { success?: unknown }).success !== 'boolean') throw hubChanged('markServiceAuthorizedAction answered without `success`')
    if (!(answer as { success: boolean }).success) throw new ServiceError('hubUnavailable', `Crew Cubed could not finish connecting ${entry.name}. Try again in a moment.`)
}

// After the phone's sheet signed in to an app of the workspace's Vault: as for a Crew Member's app, the hub
// stored the token but turns the entry active only from its web app's Vault. The action checks the person
// may add to the Vault, and leaves a managed or Composio entry, which its callback turned active, as it is.
export async function markVaultSignedIn(caller: Caller, hub: HubSession, entryId: string): Promise<void> {
    const answer = await callHubAction({ origin: hub.origin, token: hub.token, workspaceId: caller.workspaceId, send: hub.send }, 'markVaultEntryAuthorized', [entryId])
    if (!answer || typeof answer !== 'object' || typeof (answer as { ok?: unknown }).ok !== 'boolean') throw hubChanged('markVaultEntryAuthorizedAction answered without `ok`')
    if (!(answer as { ok: boolean }).ok) throw new ServiceError('hubUnavailable', 'Crew Cubed could not finish connecting this app. Try again in a moment.')
}

export async function lendAccount(org: OrgCall, caller: Caller, crewMemberId: string, body: unknown): Promise<void> {
    const { entryId } = parse(lendAccountSchema, body)
    await requireManage(org, caller, crewMemberId)
    await org('runWorkspaceTool', { params: { workspaceId: caller.workspaceId, tool: 'attach_vault_entry' }, body: { entryId, agentId: crewMemberId } })
}

// Read with the caller's own session: the hub answers only for a coworker the caller may reach.
async function waitingEntry(caller: Caller, hub: HubSession, crewMemberId: string, key: string) {
    const path = mobileApi.listAgentServices.path.replace('{id}', encodeURIComponent(crewMemberId))
    const res = await hub.send(new URL(path, hub.origin), { headers: { authorization: `Bearer ${hub.token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(caller.workspaceId) }, signal: AbortSignal.timeout(10_000) })
    if (res.status === 403 || res.status === 404) throw new ServiceError('crewMemberNotFound', 'This Crew Member is not in your workspace.')
    if (!res.ok) throw new ServiceError('hubUnavailable', 'Crew Cubed could not reach your workspace. Try again in a moment.')
    const services = z.array(installedServiceSchema).safeParse(await res.json().catch(() => null))
    if (!services.success) throw new ServiceError('hubUnavailable', 'Crew Cubed could not read your apps. Try again in a moment.')
    const entry = services.data.find(service => (service.key ?? service.slug) === key)
    if (!entry || entry.status !== 'needs_auth') throw new ServiceError('notWaitingOnSignIn', 'This app is not waiting to be connected.')
    return entry
}

// The organization's key reaches every Box: the service checks `manage` itself, as the hub does for a member.
async function requireManage(org: OrgCall, caller: Caller, crewMemberId: string): Promise<void> {
    if (caller.admin) return
    const coworkers = coworkerList.safeParse(await org('listCoworkers', { params: { workspaceId: caller.workspaceId } }))
    const boxId = coworkers.success ? coworkers.data.agents.find(agent => agent.id === crewMemberId)?.space_id : undefined
    if (!boxId) throw new ServiceError('noBoxAccess', 'You can’t change the apps of this Crew Member.')
    const members = boxMembers.safeParse(await org('listBoxMembers', { params: { workspaceId: caller.workspaceId, boxId } }))
    const manages = members.success && members.data.members.some(member => member.userId === caller.userId && member.access === 'manage')
    if (!manages) throw new ServiceError('noBoxAccess', 'You can’t change the apps of this Crew Member.')
}

async function coworkerAnswer(org: OrgCall, caller: Caller, crewMemberId: string): Promise<unknown> {
    try {
        return await org('getCoworker', { params: { workspaceId: caller.workspaceId, coworkerId: crewMemberId } })
    } catch (err) {
        if (err instanceof HubNotFound) throw new ServiceError('crewMemberNotFound', 'This Crew Member is not in your workspace.')
        throw err
    }
}

async function lendableAccounts(org: OrgCall, caller: Caller, crewMemberId: string, app: string): Promise<{ id: string; name: string; account?: string }[]> {
    const vault = paidAccounts.safeParse(await org('runWorkspaceTool', { params: { workspaceId: caller.workspaceId, tool: 'list_vault' }, body: {} }))
    if (!vault.success || !vault.data.available) return []
    return vault.data.paidAccounts
        .filter(account => account.slug === app && account.status === 'connected' && !account.coworkers.some(coworker => coworker.id === crewMemberId))
        .map(({ id, name, account }) => ({ id, name, ...(account ? { account } : {}) }))
}

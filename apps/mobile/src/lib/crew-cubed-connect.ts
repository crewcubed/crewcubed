// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A sign-in the web app can run on app.crewcubed.com (crew-cubed-web-connect.tsx) goes there; any other
// keeps Rerun's route. `null` hands the connect back to Rerun's code. An app's own OAuth server is named
// by the Crew Cubed service, which reads it where the phone cannot (docs/crew-cubed/connect-apps.md).
// Nothing here sends the customer to the desktop or the web app.
import { signInTargetSchema, type SignInTarget } from '@rerun/contracts'

import type { Caller } from '@/api/client'
import { showActionSheet } from '@/components/ui/system-dialogs'
import { readService } from '@/api/services'
import { readWorkspaceVault } from '@/api/vault'
import { WEB_ORIGIN } from '@/config/brand'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'
import { callService, ServiceCallError } from '@/data/crew-cubed-service'
import { translatorFor } from '@/i18n/translator'
import { browserSignInAvailable, runWebConnect, webConnectAvailable, type WebConnectEnd } from '@/lib/crew-cubed-web-connect'
import type { ConnectOutcome } from '@/lib/oauth-connect'

// The hub can take several seconds to record a sign-in that has reached its end page, whether or not
// the page said so in time (Google Sheets, 2026-12-15).
const READBACK_TRIES = 10
const READBACK_DELAY_MS = 1000

type ServiceRead = Awaited<ReturnType<typeof readService>>

// The service's refusal when it cannot name the app's server (apps/crew-cubed-service/lib/sign-in.ts).
const SERVER_UNKNOWN = 'signInUnknown'

// A sign-in runs in the sheet on app.crewcubed.com, where the app's consent screen names Crew Cubed. Its "Use your
// browser" link (iOS) hands it to Rerun's own route instead, which is closed on white-label addresses
// (`RERUN_ONLY_PATHS`, apps/ui/lib/brand/host-paths.ts): it opens on Rerun's address, which runs the same servers and
// takes the same signed ticket, and the auth session catches the `rerun://` return itself (Jason, 2026-12-19).
export const RERUN_SIGN_IN_ORIGIN = 'https://app.rerun.build'

// Only ever given the sign-in link the hub answered a connect with (oauth-connect.ts `signInClaim`).
export function throughRerunSignIn(url: string): string {
    try {
        const parsed = new URL(url)
        if (parsed.origin !== WEB_ORIGIN) return url
        return `${RERUN_SIGN_IN_ORIGIN}${parsed.pathname}${parsed.search}`
    } catch {
        return url
    }
}

export async function connectOnCrewCubedHub(caller: Caller, agentId: string, slug: string): Promise<ConnectOutcome | null> {
    const service = await readService(caller, agentId, slug).catch(() => null)
    if (!service) return null
    if (service.pendingAuth === 'oauth') return connectServer(caller, agentId, slug, service)
    if (service.pendingAuth === 'app') return pickPaidAccount(caller, agentId, slug, service)
    if (!webConnectAvailable(service.pendingAuth)) return null
    const ended = await runWebConnect({ kind: service.pendingAuth, agentId, key: slug, workspaceId: caller.workspaceId, title: service.name })
    if (ended.status === 'browser') return null
    // Composio and managed callbacks mark the app connected themselves: the hub's word stands while the read lags.
    const outcome = await readBack(caller, agentId, slug, ended, translatorFor('mobileProviders')('oauth.unfinished'))
    return outcome.status === 'error' && ended.status === 'finished' && ended.hubSaid === 'success' ? { status: 'connected' } : outcome
}

// An app of the workspace's Vault, from the phone's Apps screen. Rerun's route for it is closed on our host
// ("Not found"), so the sheet signs it in on the hub's web routes, which take the entry itself. An MCP
// sign-in stores the token only: the service then turns the entry active as the web app does (connect-apps.md).
export async function connectVaultOnCrewCubedHub(caller: Caller, itemId: string): Promise<ConnectOutcome | null> {
    const unfinished = translatorFor('mobileProviders')('oauth.unfinished')
    const entry = await readVaultEntry(caller, itemId)
    if (!entry) return { status: 'error', message: unfinished }
    const ended = await runWebConnect({ kind: 'vault', vaultItemId: itemId, slug: entry.slug, workspaceId: caller.workspaceId, title: entry.name })
    if (ended.status === 'browser') return null
    if (ended.status === 'error') return ended
    if (ended.status === 'finished') {
        try {
            await markVaultSignedIn(caller, itemId)
        } catch (err) {
            return { status: 'error', message: err instanceof ServiceCallError && err.code ? err.message : connectText('signedInNotConnected', entry.name) }
        }
    }
    const tries = ended.status === 'finished' ? READBACK_TRIES : 1
    for (let attempt = 0; attempt < tries; attempt++) {
        if (attempt > 0) await new Promise(resolve => setTimeout(resolve, READBACK_DELAY_MS))
        if ((await readVaultEntry(caller, itemId))?.state === 'connected') return { status: 'connected' }
    }
    if (ended.status === 'cancelled') return ended
    return { status: 'error', message: connectText('signedInNotConnected', entry.name) }
}

const readVaultEntry = async (caller: Caller, itemId: string) => (await readWorkspaceVault(caller).catch(() => null))?.entries.find(entry => entry.id === itemId) ?? null

const markVaultSignedIn = (caller: Caller, itemId: string): Promise<void> => callService(serviceOrigin(), caller, `/v1/vault/${encodeURIComponent(itemId)}/signed-in`, null, { method: 'POST' })

async function connectServer(caller: Caller, agentId: string, key: string, service: ServiceRead): Promise<ConnectOutcome | null> {
    // A server the service cannot name (ElevenLabs, 2026-12-19) signs in on Rerun's route, in the browser, where the
    // app can take the return (iOS; Android from APK 52). A refusal
    // with a reason (no access to the Crew Member) is shown.
    let target: SignInTarget | null
    try {
        target = await signInTarget(caller, agentId, key)
    } catch (err) {
        if (err instanceof ServiceCallError && err.code && (err.code !== SERVER_UNKNOWN || !browserSignInAvailable())) return { status: 'error', message: err.message }
        target = null
    }
    if (target?.kind !== 'oauth') return browserSignInAvailable() ? null : { status: 'error', message: connectText('notYet', service.name) }
    const ended = await runWebConnect({ kind: 'mcp', agentId, serverName: target.serverName, mcpUrl: target.mcpUrl, workspaceId: caller.workspaceId, title: service.name })
    if (ended.status === 'browser') return null
    // The hub stores the token but marks the app connected only from its web app: the service runs that step
    // (connect-apps.md). A sign-in is still never shown as connected before the hub reads it back so.
    if (ended.status === 'finished' && ended.hubSaid === 'success') {
        try {
            await markSignedIn(caller, agentId, key)
        } catch (err) {
            return { status: 'error', message: err instanceof ServiceCallError && err.code ? err.message : connectText('signedInNotConnected', service.name) }
        }
    }
    return readBack(caller, agentId, key, ended, connectText('signedInNotConnected', service.name))
}

// A paid app (LinkedIn Pro, WhatsApp Pro) acts through one of the workspace's accounts: the person picks
// it, the service lends it. Adding a first account has no route the phone may use yet (connect-apps.md, known gap 1).
async function pickPaidAccount(caller: Caller, agentId: string, key: string, service: ServiceRead): Promise<ConnectOutcome> {
    let target: SignInTarget
    try {
        target = await signInTarget(caller, agentId, key)
    } catch (err) {
        return { status: 'error', message: err instanceof ServiceCallError && err.code ? err.message : connectText('notYet', service.name) }
    }
    if (target.kind !== 'app') return { status: 'error', message: connectText('notYet', service.name) }
    if (target.accounts.length === 0) return { status: 'error', message: connectText('noAccounts', service.name) }
    const picked = await chooseAccount(service.name, target.accounts)
    if (!picked) return { status: 'cancelled' }
    try {
        await lendAccount(caller, agentId, picked.id)
    } catch (err) {
        return { status: 'error', message: err instanceof ServiceCallError && err.code ? err.message : connectText('lendFailed', service.name) }
    }
    return readBack(caller, agentId, key, { status: 'finished', hubSaid: 'success' }, connectText('lendFailed', service.name))
}

type PaidAccount = Extract<SignInTarget, { kind: 'app' }>['accounts'][number]

function chooseAccount(name: string, accounts: PaidAccount[]): Promise<PaidAccount | null> {
    const options = [...accounts.map(account => (account.account ? `${account.name} · ${account.account}` : account.name)), translatorFor('mobileCommon')('actions.cancel')]
    return new Promise(resolve => showActionSheet({ title: connectText('pickAccount', name), options, cancelButtonIndex: accounts.length }, index => resolve(accounts[index] ?? null)))
}

const serviceOrigin = (): string => {
    if (!SERVICE_ORIGIN) throw new ServiceCallError('Crew Cubed is not reachable from this app.', null)
    return SERVICE_ORIGIN
}

const signInTarget = (caller: Caller, agentId: string, key: string): Promise<SignInTarget> => callService(serviceOrigin(), caller, `/v1/crew-members/${encodeURIComponent(agentId)}/sign-in/${encodeURIComponent(key)}`, signInTargetSchema)

const markSignedIn = (caller: Caller, agentId: string, key: string): Promise<void> => callService(serviceOrigin(), caller, `/v1/crew-members/${encodeURIComponent(agentId)}/sign-in/${encodeURIComponent(key)}`, null, { method: 'POST' })

const lendAccount = (caller: Caller, agentId: string, entryId: string): Promise<void> => callService(serviceOrigin(), caller, `/v1/crew-members/${encodeURIComponent(agentId)}/accounts`, null, { method: 'POST', body: { entryId } })

// The registry says whether the app is connected, not the sheet. A cancelled sheet is read once too: the
// provider may have handed the token over before the sheet was closed.
async function readBack(caller: Caller, agentId: string, key: string, ended: Exclude<WebConnectEnd, { status: 'browser' }>, notConnected: string): Promise<ConnectOutcome> {
    if (ended.status === 'error') return ended
    const tries = ended.status === 'finished' ? READBACK_TRIES : 1
    for (let attempt = 0; attempt < tries; attempt++) {
        if (attempt > 0) await new Promise(resolve => setTimeout(resolve, READBACK_DELAY_MS))
        const after = await readService(caller, agentId, key).catch(() => null)
        if (after?.installStatus === 'active') return { status: 'connected' }
    }
    if (ended.status === 'cancelled') return ended
    return { status: 'error', message: notConnected }
}

// The Crew Cubed texts are merged into the packs at load (messages.ts); their keys are too deep for
// use-intl's types outside a component.
const connectText = (key: 'notYet' | 'signedInNotConnected' | 'pickAccount' | 'noAccounts' | 'lendFailed', name: string): string => (translatorFor('mobileTemplates') as unknown as (key: string, values: Record<string, string>) => string)(`connect.${key}`, { name })

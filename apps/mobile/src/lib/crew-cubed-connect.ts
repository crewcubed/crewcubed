// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A sign-in the web app can run on app.crewcubed.com (crew-cubed-web-connect.tsx) goes there; any other
// keeps Rerun's route. `null` hands the connect back to Rerun's code.
import type { Caller } from '@/api/client'
import { readService } from '@/api/services'
import { translatorFor } from '@/i18n/translator'
import { runWebConnect, webConnectAvailable } from '@/lib/crew-cubed-web-connect'
import type { ConnectOutcome } from '@/lib/oauth-connect'

export async function connectOnCrewCubedHub(caller: Caller, agentId: string, slug: string): Promise<ConnectOutcome | null> {
    const service = await readService(caller, agentId, slug).catch(() => null)
    if (!service) return null
    // A server's own sign-in needs its address, which the hub gives the phone nowhere: the desktop app runs it.
    if (service.pendingAuth === 'oauth' || service.pendingAuth === 'app') return { status: 'error', message: desktopHint(service.name) }
    if (!webConnectAvailable(service.pendingAuth)) return null
    const ended = await runWebConnect({ kind: service.pendingAuth, agentId, key: slug, workspaceId: caller.workspaceId, title: service.name })
    if (ended.status !== 'finished') return ended
    const after = await readService(caller, agentId, slug)
    return after.installStatus === 'active' ? { status: 'connected' } : { status: 'error', message: translatorFor('mobileProviders')('oauth.unfinished') }
}

// The Crew Cubed texts are merged into the packs at load (messages.ts); their keys are too deep for
// use-intl's types outside a component.
const desktopHint = (name: string): string => (translatorFor('mobileTemplates') as unknown as (key: string, values: Record<string, string>) => string)('connect.onDesktop', { name })

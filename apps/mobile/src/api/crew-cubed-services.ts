// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Two routes of the hub the phone did not call: sign an app's account out (the app stays and waits for a
// new sign-in), and take the app off the Crew Member. The web app has both; Rerun's phone only adds.
// Declared here rather than in Rerun's `mobileApi`, with the same shapes the hub answers.
import { hubEndpoint, resetConnectionSchema } from '@rerun/contracts'

import { hub, type Caller } from '@/api/client'

const crewCubedServiceApi = {
    resetServiceConnection: hubEndpoint({ method: 'POST', path: '/api/v1/agents/{id}/services/{slug}/reset', response: resetConnectionSchema }),
    uninstallService: hubEndpoint({ method: 'DELETE', path: '/api/v1/agents/{id}/services/{slug}', response: 'none' }),
}

export async function disconnectService(caller: Caller, agentId: string, slug: string): Promise<void> {
    await hub(crewCubedServiceApi.resetServiceConnection, { ...caller, params: { id: agentId, slug } })
}

export async function removeService(caller: Caller, agentId: string, slug: string): Promise<void> {
    await hub(crewCubedServiceApi.uninstallService, { ...caller, params: { id: agentId, slug } })
}

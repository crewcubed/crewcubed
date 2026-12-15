// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Routes of the hub the Crew Cubed phone calls that Rerun's `mobileApi` does not list. The hub serves
// them for its web app; they are declared here so no path of the hub is written by hand in the app
// (apps/mobile/src/api/hub-paths.test.ts).
import { hubEndpoint } from './hub-endpoint.js'
import { resetConnectionSchema } from './service.js'

export const crewCubedHubApi = {
    resetServiceConnection: hubEndpoint({ method: 'POST', path: '/api/v1/agents/{id}/services/{slug}/reset', response: resetConnectionSchema }),
    uninstallService: hubEndpoint({ method: 'DELETE', path: '/api/v1/agents/{id}/services/{slug}', response: 'none' }),
}

// An app sign-in in the phone's sheet starts on these routes of the hub, and the sheet only loads the
// hub's API, never its pages (docs/crew-cubed/connect-apps.md).
export const CREW_CUBED_SIGN_IN_STARTS = {
    composio: () => '/api/oauth/composio/start',
    managed: (slug: string) => `/api/oauth/managed/${encodeURIComponent(slug)}/start`,
    // An app's own MCP server: the server and its address come from the Crew Cubed service (`signInTarget`).
    mcp: () => '/api/mcp/oauth/start',
} as const

export const HUB_API_PREFIX = '/api/'

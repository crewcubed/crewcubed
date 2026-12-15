// One entry for every /v1 call: who is calling, then the endpoint. The service can be paused without a deploy.
import { bearerOf, callerOf } from './identity.js'
import { errorResponse, jsonResponse, ServiceError } from './errors.js'
import { orgClient, type HubConfig } from './hub.js'
import { getPins, storePins, upstashStore } from './pins.js'
import { lendAccount, markSignedIn, signInTarget } from './sign-in.js'
import { abilities, catalog, pictureNames, createDept, deleteDept, installTemplate, listDepts, moveCrewMember, renameDept, saveAsTemplate, switchCrewMember } from './handlers.js'

// KV_REST_API_URL and KV_REST_API_TOKEN are set by Vercel's Upstash for Redis integration.
export type ServiceEnv = { HUB_ORIGIN?: string; ORG_KEY_APP?: string; SERVICE_PAUSED?: string; KV_REST_API_URL?: string; KV_REST_API_TOKEN?: string }

// Vercel may hand the function the rewritten address (`/api/v1?path=depts/b1`) or the one asked for.
export function pathOf(url: URL): string {
    const rewritten = url.pathname === '/api/v1' ? url.searchParams.get('path') : null
    const path = rewritten !== null ? `/v1/${rewritten}` : url.pathname.replace(/^\/api(?=\/v1(\/|$))/, '')
    return path.replace(/\/+$/, '')
}

export async function handle(req: Request, env: ServiceEnv, send: typeof fetch = fetch): Promise<Response> {
    try {
        const paused = env.SERVICE_PAUSED ?? 'off'
        if (paused === 'all' || (paused === 'writes' && req.method !== 'GET')) throw new ServiceError('servicePaused', 'Crew Cubed is updating this part of the app. Try again in a few minutes.')
        if (!env.HUB_ORIGIN || !env.ORG_KEY_APP) throw new ServiceError('servicePaused', 'Crew Cubed is not set up yet.')
        const config: HubConfig = { origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send }
        const org = orgClient(config)
        const path = pathOf(new URL(req.url))
        const body = req.method === 'GET' || req.method === 'DELETE' ? undefined : await req.json().catch(() => null)

        const caller = await callerOf(req, env.HUB_ORIGIN, org, send)
        if (req.method === 'GET' && path === '/v1/catalog') return jsonResponse(await catalog(org))
        if (req.method === 'POST' && path === '/v1/templates/install') return jsonResponse(await installTemplate(org, caller, body))
        if (req.method === 'GET' && path === '/v1/depts') return jsonResponse(await listDepts(org, caller))
        if (req.method === 'POST' && path === '/v1/depts') return jsonResponse(await createDept(org, caller, body), 201)
        const dept = path.match(/^\/v1\/depts\/([^/]+)$/)?.[1]
        if (dept && req.method === 'PATCH') return jsonResponse(await renameDept(org, caller, decodeURIComponent(dept), body))
        if (dept && req.method === 'DELETE') return jsonResponse(await deleteDept(org, caller, decodeURIComponent(dept)))
        if (req.method === 'GET' && path === '/v1/abilities') return jsonResponse(await abilities(org, caller))
        if (req.method === 'GET' && path === '/v1/picture-names') return jsonResponse(await pictureNames(org))
        if (path === '/v1/pins' && (req.method === 'GET' || req.method === 'PUT')) {
            if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) throw new ServiceError('servicePaused', 'Crew Cubed is not set up yet.')
            const store = upstashStore({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send })
            return jsonResponse(req.method === 'GET' ? await getPins(store, caller) : await storePins(store, caller, body))
        }
        const member = path.match(/^\/v1\/crew-members\/([^/]+)\/(dept|template|active)$/)
        if (member?.[2] === 'dept' && req.method === 'PATCH') return jsonResponse(await moveCrewMember(org, caller, decodeURIComponent(member[1]), body))
        if (member?.[2] === 'active' && req.method === 'PATCH') return jsonResponse(await switchCrewMember(org, caller, decodeURIComponent(member[1]), body))
        if (member?.[2] === 'template' && req.method === 'POST') return jsonResponse(await saveAsTemplate(org, caller, decodeURIComponent(member[1]), body), 201)
        // [CREW-CUBED] Connecting apps from the phone (docs/crew-cubed/connect-apps.md).
        const signIn = path.match(/^\/v1\/crew-members\/([^/]+)\/sign-in\/([^/]+)$/)
        const session = { origin: env.HUB_ORIGIN, token: bearerOf(req) as string, send }
        if (signIn && req.method === 'GET') return jsonResponse(await signInTarget(org, caller, session, decodeURIComponent(signIn[1] as string), decodeURIComponent(signIn[2] as string)))
        if (signIn && req.method === 'POST') return jsonResponse(await markSignedIn(org, caller, session, decodeURIComponent(signIn[1] as string), decodeURIComponent(signIn[2] as string)))
        const accounts = path.match(/^\/v1\/crew-members\/([^/]+)\/accounts$/)?.[1]
        if (accounts && req.method === 'POST') return jsonResponse(await lendAccount(org, caller, decodeURIComponent(accounts), body))
        return Response.json({ error: { code: 'badInput', message: 'Unknown endpoint.' } }, { status: 404 })
    } catch (err) {
        return errorResponse(err)
    }
}

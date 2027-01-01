// One entry for every /v1 call: who is calling, then the endpoint. The service can be paused without a deploy.
import { CREW_CUBED_SERVICE_HEADERS } from '@rerun/contracts'

import { changeTimeZone, giveCrewZone, readTimeZone } from './crew-zone.js'
import { activeWorkspace, bearerOf, callerOf, joinInvited, requireAdmin, sessionOf, type Caller } from './identity.js'
import { errorResponse, jsonResponse, ServiceError } from './errors.js'
import { approvedClient, BILLING_OPERATIONS, chiefClient, CLOSING_OPERATIONS, orgClient, signUpClient, type HubConfig, type OrgCall } from './hub.js'
import { getPins, storePins, upstashStore } from './pins.js'
import { copyLink } from './copy-link.js'
import { collabKeyIsSet, collabPerson, requireCollabKey, type Kept } from './collab-person.js'
import { screenPage } from './chief-screens.js'
import { sharePage } from './share-page.js'
import { readCustomCubes, saveCustomCube, takeOffCustomCube } from './custom-cubes.js'
import { addShare, readShare, revokeShare, shareCrewMember, wrapShare } from './shares.js'
import { lendAccount, markSignedIn, markVaultSignedIn, signInTarget } from './sign-in.js'
import { giveTemplateCubes } from './template-cubes.js'
import { abilities, catalog, pictureNames, createDept, deleteDept, installTemplate, listDepts, moveCrewMember, renameDept, renameWorkspace, saveAsTemplate, switchCrewMember } from './handlers.js'
import { changeWorkspacePicture } from './workspace-picture.js'
import { giveInviteDepts, inviteDepts, inviteMember, saveInviteDepts, sweepInviteDepts } from './invite-depts.js'
import { sendWaitingInvites } from './invite-email.js'
import { forStripeMode, upstashCommands, type KvCommand } from './kv.js'
import { isLiveKey, stripeClient, verifyStripeSignature } from './stripe.js'
import { buyCredits } from './credits.js'
import { payPage, returnedPage } from './pay-page.js'
import { bringGuideUpToDate, sweepGuides } from './guide.js'
import { ensureChiefLink, hasCrewTools, hasNextTools, nextRolloutOf, linkedChiefId, linkRolloutOf, rotateBefore as rotateBeforeOf, sweepChiefLinks, voidBefore } from './chief-link.js'
import { personalCards, viewOf } from './chief-questions.js'
import { personOf } from './person.js'
import { approveRequest, declineRequest, waitingRequests, type RequestStore } from './chief-requests.js'
import { approvalBudget } from './chief-limits.js'
import { upstash } from './redis.js'
import { kindOf, type WorkspaceKind } from './workspace-kind.js'
import { advanceSignUp, noteSignUp, sweepSignUps, workspaceSetUp, type SignUpDeps } from './signup.js'
import { advanceOtherWorkspace, joinReady, otherWorkspace, otherWorkspaceSetUp, startOtherWorkspace, sweepOtherWorkspaces } from './other-workspace.js'
import { resendMail } from './signup-email.js'
import { refreshEmailPage } from './crew-email.js'
import { billingPortal, changeUpgrades, handleStripeEvent, loadRecord, sweepUpgrades, upgradesView, type UpgradeDeps, type UpgradePrices } from './upgrades.js'

// KV_REST_API_URL and KV_REST_API_TOKEN are set by Vercel's Upstash for Redis integration.
export type ServiceEnv = {
    HUB_ORIGIN?: string
    ORG_KEY_APP?: string
    SERVICE_PAUSED?: string
    KV_REST_API_URL?: string
    KV_REST_API_TOKEN?: string
    // Upgrades (docs/crew-cubed/upgrades.md). An owner key of the organization, used only to resize.
    ORG_KEY_BILLING?: string
    STRIPE_UPGRADES_KEY?: string
    STRIPE_UPGRADES_WEBHOOK_SECRET?: string
    UPGRADES_LIVE?: string
    UPGRADES_RETURN_URL?: string
    UPGRADE_PRICE_MEDIUM?: string
    UPGRADE_PRICE_LARGE?: string
    // Comma-separated Stripe price ids of the AI credit packs.
    UPGRADE_CREDIT_PRICES?: string
    // The payment link that sells the Crew Cubed plan; not a secret. Defaults to the live one.
    PLAN_PAYMENT_LINK?: string
    PLAN_MONTHLY_CREDITS?: string
    // `on`: a plan that ended closes its workspaces (docs/crew-cubed/designs/plan-end.md).
    PLAN_END_CLOSES?: string
    // Jason's own workspace: Chief there tells him when a paid upgrade could not be applied.
    UPGRADES_ALERT_WORKSPACE?: string
    // While set, the App Guide and the email page reach only these workspaces (ids, comma-separated): the
    // first rollout runs on our own workspace before every customer's (docs/crew-cubed/app-guide.md).
    GUIDE_ROLLOUT_WORKSPACES?: string
    // Which workspaces' Chief get our tools (docs/crew-cubed/chief-powers.md, "Token"): ids, comma-separated, or `all`.
    // Unset reaches nobody.
    CHIEF_LINK_ROLLOUT?: string
    // Which of them also get the tools that change the crew (docs/crew-cubed/designs/chief-crew-manager.md).
    CHIEF_CREW_ROLLOUT?: string
    // Which of those try the newest tools first, and Chief's latest rules (lib/chief-rules.ts), which teach them. The
    // others keep the rules they have: `all` once the newest are everybody's.
    CHIEF_NEXT_ROLLOUT?: string
    // An ISO date: every link issued before it is replaced on the next sweep, when one may have leaked.
    CHIEF_LINK_ROTATE_BEFORE?: string
    // Chief's own organization key, and the switch that stops his tools and what they asked for.
    ORG_KEY_CHIEF?: string
    CHIEF_MCP_PAUSED?: string
    // Where share links point (docs/crew-cubed/designs/own-add-a-copy.md); crewcubed.com forwards /s/* here.
    SHARE_ORIGIN?: string
    // The bearer a scheduler sends to POST /v1/upgrades/sweep (Vercel Cron sends CRON_SECRET).
    CRON_SECRET?: string
    // New customers' workspaces made by the service (docs/crew-cubed/designs/sign-up.md): `on`, or the HQ Chief makes them.
    SIGN_UPS?: string
    // Personal gets a workspace of its own, led by Butler, and Both makes two (docs/crew-cubed/crew-home-plan.md): `on` for
    // everybody, or only for the payers whose addresses it lists, comma-separated.
    PERSONAL_WORKSPACES?: string
    RESEND_API_KEY?: string
    SIGN_UP_EMAIL_FROM?: string
    // The signing secret of the organization's webhook for `workspace.ready` and `workspace.setup_failed`.
    HUB_EVENTS_SECRET?: string
    SERVICE_ORIGIN?: string
    // Crew Collab's own key, for its one question (lib/collab-person.ts). Unset, the question does not exist.
    COLLAB_PERSON_KEY?: string
}

const NOT_SET_UP = 'Crew Cubed is not set up yet.'

const PLAN_PAYMENT_LINK = 'plink_1Um199Cg2wR2dUUtn05PLvwV'

function upgradeDeps(env: ServiceEnv, org: OrgCall, send: typeof fetch): UpgradeDeps {
    const key = env.STRIPE_UPGRADES_KEY
    if (!key || !env.KV_REST_API_URL || !env.KV_REST_API_TOKEN || !env.HUB_ORIGIN) throw new ServiceError('paymentUnavailable', 'Upgrades are not open yet.')
    if (isLiveKey(key) && env.UPGRADES_LIVE !== 'on') throw new ServiceError('paymentUnavailable', 'Upgrades are not open yet.')
    const prices: UpgradePrices = Object.fromEntries(
        Object.entries({ medium: env.UPGRADE_PRICE_MEDIUM, large: env.UPGRADE_PRICE_LARGE }).filter(([, id]) => !!id),
    )
    const payOrigin = (env.SERVICE_ORIGIN ?? 'https://service.crewcubed.com').replace(/\/+$/, '')
    return {
        stripe: stripeClient(key, send),
        kv: forStripeMode(upstashCommands({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }, 'Crew Cubed could not reach your upgrades. Try again in a moment.'), isLiveKey(key)),
        org,
        billingOrg: env.ORG_KEY_BILLING ? orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_BILLING, fetch: send }, BILLING_OPERATIONS) : null,
        prices,
        creditPrices: (env.UPGRADE_CREDIT_PRICES ?? '').split(',').map(id => id.trim()).filter(Boolean),
        returnUrl: env.UPGRADES_RETURN_URL ?? `${payOrigin}/v1/returned`,
        payOrigin,
        planLink: env.PLAN_PAYMENT_LINK ?? PLAN_PAYMENT_LINK,
        signUp: null,
        closingOrg: env.PLAN_END_CLOSES === 'on' && env.ORG_KEY_APP ? orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send }, CLOSING_OPERATIONS) : null,
        planCredits: /^\d{1,5}$/.test(env.PLAN_MONTHLY_CREDITS ?? '') ? Number(env.PLAN_MONTHLY_CREDITS) : 0,
        alertWorkspace: /^\d+$/.test(env.UPGRADES_ALERT_WORKSPACE ?? '') ? Number(env.UPGRADES_ALERT_WORKSPACE) : null,
    }
}

export function personalFor(setting = ''): (email: string | null) => boolean {
    if (setting.trim() === 'on') return () => true
    const testers = new Set(setting.toLowerCase().split(',').map(entry => entry.trim()).filter(entry => entry.includes('@')))
    return email => testers.has((email ?? '').trim().toLowerCase())
}

const mailer = (env: ServiceEnv, send: typeof fetch) => (env.RESEND_API_KEY ? resendMail(env.RESEND_API_KEY, env.SIGN_UP_EMAIL_FROM ?? 'Crew Cubed <chief@crewcubed.com>', send) : null)

// Null while sign-ups are not made here (SIGN_UPS): the HQ Chief makes them then.
function signUpDeps(env: ServiceEnv, deps: UpgradeDeps, send: typeof fetch): SignUpDeps | null {
    if (env.SIGN_UPS !== 'on' || !env.HUB_ORIGIN || !env.ORG_KEY_APP || !env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) return null
    const redis = upstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send })
    return {
        ...deps,
        signUpOrg: signUpClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send }),
        sendMail: mailer(env, send),
        wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
        personalWorkspaces: personalFor(env.PERSONAL_WORKSPACES),
        prepareChief: async workspaceId => {
            const now = Math.floor(Date.now() / 1000)
            const rotateBefore = rotateBeforeOf(env)
            // Only once the tools are every workspace's; otherwise their sweeps decide.
            if (linkRolloutOf(env.CHIEF_LINK_ROLLOUT) === 'all' && !Number.isNaN(rotateBefore)) await ensureChiefLink(deps.org, redis, workspaceId, now, { serviceOrigin: serviceOriginOf(env), rotateBefore: Math.min(rotateBefore, now) })
            if (!rolloutOf(env)) await bringGuideUpToDate(deps.org, deps.kv, workspaceId, now)
        },
    }
}

// Its own path and cron, so a slow hub never holds up the upgrades' sweep.
async function signUpSweep(req: Request, env: ServiceEnv, send: typeof fetch): Promise<Response> {
    if (!env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) return Response.json({ error: 'not allowed' }, { status: 401 })
    if (env.SIGN_UPS !== 'on') return Response.json({ off: true })
    if (!env.HUB_ORIGIN || !env.ORG_KEY_APP) return Response.json({ error: 'not set up' }, { status: 503 })
    const signUps = signUpDeps(env, upgradeDeps(env, orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send }), send), send)
    if (signUps) await sweepSignUps(signUps)
    if (signUps) await sweepOtherWorkspaces(signUps)
    return Response.json({ done: true })
}

// The hub's signed events (`workspace.ready`, `workspace.setup_failed`), signed the way Stripe signs.
async function hubEvent(req: Request, env: ServiceEnv, send: typeof fetch, later: Later): Promise<Response> {
    if (!env.HUB_EVENTS_SECRET || !env.HUB_ORIGIN || !env.ORG_KEY_APP) return Response.json({ error: 'not set up' }, { status: 503 })
    const raw = await req.text()
    if (!(await verifyStripeSignature(raw, req.headers.get('rerun-signature'), env.HUB_EVENTS_SECRET))) return Response.json({ error: 'bad signature' }, { status: 400 })
    const event = JSON.parse(raw) as { type?: string; workspace?: { id?: string | number } }
    const workspaceId = Number(event.workspace?.id)
    if ((event.type === 'workspace.ready' || event.type === 'workspace.setup_failed') && Number.isInteger(workspaceId) && workspaceId > 0) {
        const signUps = signUpDeps(env, upgradeDeps(env, orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send }), send), send)
        if (signUps) later(workspaceSetUp(signUps, workspaceId).catch(err => console.error('[crew-cubed-service] sign-up: event not handled', workspaceId, err instanceof Error ? err.message : 'unknown')))
        if (signUps) later(otherWorkspaceSetUp(signUps, workspaceId).catch(err => console.error('[crew-cubed-service] other workspace: event not handled', workspaceId, err instanceof Error ? err.message : 'unknown')))
    }
    return Response.json({ received: true })
}

// Stripe's calls carry no hub session and are signed over the raw body, so they come before everything else.
async function stripeWebhook(req: Request, env: ServiceEnv, send: typeof fetch, later: Later): Promise<Response> {
    const secret = env.STRIPE_UPGRADES_WEBHOOK_SECRET
    if (!secret || !env.HUB_ORIGIN || !env.ORG_KEY_APP) return Response.json({ error: 'not set up' }, { status: 503 })
    const raw = await req.text()
    if (!(await verifyStripeSignature(raw, req.headers.get('stripe-signature'), secret))) return Response.json({ error: 'bad signature' }, { status: 400 })
    const org = orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send })
    const deps = upgradeDeps(env, org, send)
    const signUps = signUpDeps(env, deps, send)
    // The row is saved before Stripe hears `received`; the work goes on after it.
    const signUp = signUps && (async (id: string) => void ((await noteSignUp(signUps, id)) && later(advanceSignUp(signUps, id))))
    await handleStripeEvent({ ...deps, signUp }, JSON.parse(raw))
    return Response.json({ received: true })
}

async function sweep(req: Request, env: ServiceEnv, send: typeof fetch): Promise<Response> {
    if (!env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) return Response.json({ error: 'not allowed' }, { status: 401 })
    if (!env.HUB_ORIGIN || !env.ORG_KEY_APP) return Response.json({ error: 'not set up' }, { status: 503 })
    const org = orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send })
    return Response.json(await sweepUpgrades(upgradeDeps(env, org, send)))
}

export function rolloutOf(env: ServiceEnv): ReadonlySet<number> | null {
    const ids = (env.GUIDE_ROLLOUT_WORKSPACES ?? '').split(',').map(id => id.trim()).filter(id => /^\d+$/.test(id))
    return ids.length > 0 ? new Set(ids.map(Number)) : null
}

// Its own path and cron, so a slow workspace never holds up the upgrades' sweep (docs/crew-cubed/app-guide.md).
async function guideSweep(req: Request, env: ServiceEnv, send: typeof fetch): Promise<Response> {
    if (!env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) return Response.json({ error: 'not allowed' }, { status: 401 })
    if (!env.HUB_ORIGIN || !env.ORG_KEY_APP || !env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) return Response.json({ error: 'not set up' }, { status: 503 })
    const org = orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send })
    const kv = upstashCommands({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }, 'unreachable')
    const result = await sweepGuides(org, kv, Math.floor(Date.now() / 1000), rolloutOf(env), nextRolloutOf(env))
    console.log('[crew-cubed-service] guide sweep', JSON.stringify(result))
    return Response.json(result)
}

const DEFAULT_SERVICE_ORIGIN = 'https://service.crewcubed.com'
function inviteKv(env: ServiceEnv, send: typeof fetch): KvCommand {
    if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) throw new ServiceError('servicePaused', NOT_SET_UP)
    return upstashCommands({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }, 'Crew Cubed could not keep your choice of Depts. Try again in a moment.')
}

// Without a store nothing was ever marked Personal.
async function workspaceKind(env: ServiceEnv, send: typeof fetch, workspaceId: number): Promise<WorkspaceKind> {
    if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) return 'work'
    return kindOf(upstashCommands({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }, 'Crew Cubed could not reach your library. Try again in a moment.'), workspaceId)
}

export const serviceOriginOf = (env: ServiceEnv) => (env.SERVICE_ORIGIN ?? DEFAULT_SERVICE_ORIGIN).replace(/\/+$/, '')

async function chiefLinkSweep(req: Request, env: ServiceEnv, send: typeof fetch): Promise<Response> {
    if (!env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) return Response.json({ error: 'not allowed' }, { status: 401 })
    if (!env.HUB_ORIGIN || !env.ORG_KEY_APP || !env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) return Response.json({ error: 'not set up' }, { status: 503 })
    const org = orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send })
    const redis = upstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send })
    const rotateBefore = rotateBeforeOf(env)
    if (Number.isNaN(rotateBefore)) return Response.json({ error: 'CHIEF_LINK_ROTATE_BEFORE is not a date' }, { status: 503 })
    const now = Math.floor(Date.now() / 1000)
    // A date still to come would replace every link on every run.
    const settings = { serviceOrigin: serviceOriginOf(env), rotateBefore: Math.min(rotateBefore, now) }
    const result = await sweepChiefLinks(org, redis, now, linkRolloutOf(env.CHIEF_LINK_ROLLOUT), settings)
    console.log('[crew-cubed-service] chief link sweep', JSON.stringify(result))
    // Whoever joined since: the Depts. picked in their invitation (lib/invite-depts.ts).
    const depts = await sweepInviteDepts(org, inviteKv(env, send)).catch(err => ({ error: err instanceof Error ? err.message : 'unknown' }))
    console.log('[crew-cubed-service] invite depts sweep', JSON.stringify(depts))
    const invites = await sendWaitingInvites(org, inviteKv(env, send), mailer(env, send)).catch(err => ({ error: err instanceof Error ? err.message : 'unknown' }))
    console.log('[crew-cubed-service] invite emails', JSON.stringify(invites))
    return Response.json(result)
}

// Vercel may hand the function the rewritten address (`/api/v1?path=depts/b1`) or the one asked for (`/s/<code>`).
export function pathOf(url: URL): string {
    const rewritten = url.pathname === '/api/v1' ? url.searchParams.get('path') : null
    const path = rewritten !== null ? `/v1/${rewritten}` : url.pathname.replace(/^\/api(?=\/v1(\/|$))/, '').replace(/^\/s\/(?=[^/]+\/?$)/, '/v1/share-page/').replace(/^\/open\/(?=[^/]+\/?$)/, '/v1/open/')
    return path.replace(/\/+$/, '')
}

const DEFAULT_SHARE_ORIGIN = 'https://crewcubed.com'

function shareStore(env: ServiceEnv, send: typeof fetch) {
    if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) throw new ServiceError('servicePaused', 'Sharing is not open yet.')
    return upstashCommands({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }, 'Crew Cubed could not reach this link. Try again in a moment.')
}

function cubeStore(env: ServiceEnv, send: typeof fetch) {
    if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) throw new ServiceError('servicePaused', NOT_SET_UP)
    return upstashCommands({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }, 'Crew Cubed could not save this cube. Try again in a moment.')
}

function requestStore(env: ServiceEnv, send: typeof fetch, workspaceId: number): RequestStore {
    if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) throw new ServiceError('servicePaused', NOT_SET_UP)
    return { redis: upstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }), workspaceId, nowSeconds: () => Math.floor(Date.now() / 1000), voidBefore: voidBefore(env) }
}

// An admin's answer to what Chief asked (docs/crew-cubed/designs/chief-approvals.md): the only place that can write for him.
async function answerRequest(env: ServiceEnv, send: typeof fetch, { workspaceId, userId }: Caller, token: string, cardId: string, answer: 'approve' | 'decline') {
    const store = requestStore(env, send, workspaceId)
    const view = await viewOf(store, cardId, userId)
    const id = view?.requestId ?? cardId
    // A no goes through while the changes are paused.
    if ((env.CHIEF_MCP_PAUSED === 'on' && answer === 'approve') || !env.HUB_ORIGIN || !env.ORG_KEY_CHIEF) throw new ServiceError('servicePaused', 'These changes are paused right now. Try again later.')
    const config: HubConfig = { origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_CHIEF, fetch: send }
    const person = personOf({ origin: env.HUB_ORIGIN, token, workspaceId, userId, send, ...(view ? { shown: view.shown } : {}) })
    const ctx = { org: chiefClient(config), workspaceId, crewTools: hasCrewTools(env, workspaceId), nextTools: hasNextTools(env, workspaceId), chiefId: await linkedChiefId(store.redis, workspaceId), reserve: approvalBudget(store.redis, () => new Date()), personal: (await kindOf(store.redis, workspaceId)) === 'personal' }
    return answer === 'decline' ? declineRequest(store, ctx, person, id) : approveRequest(store, ctx, approvedClient(config), person, id)
}

// One memory per running service, and one per made-up hub in the tests.
const keptByHub = new WeakMap<typeof fetch, Kept>()

const unknownEndpoint = () => Response.json({ error: { code: 'badInput', message: 'Unknown endpoint.' } }, { status: 404 })

// It only reads, so `writes` does not pause it.
async function collabQuestion(req: Request, env: ServiceEnv, send: typeof fetch): Promise<Response> {
    if (!collabKeyIsSet(env.COLLAB_PERSON_KEY)) return unknownEndpoint()
    requireCollabKey(req, env.COLLAB_PERSON_KEY)
    if (env.SERVICE_PAUSED === 'all' || !env.HUB_ORIGIN || !env.ORG_KEY_APP) throw new ServiceError('servicePaused', NOT_SET_UP)
    const kept = keptByHub.get(send) ?? new Map()
    keptByHub.set(send, kept)
    return jsonResponse(await collabPerson(orgClient({ origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send }), kept, await req.json().catch(() => null)))
}

// Vercel puts the visitor's address first in x-forwarded-for.
const addressOf = (req: Request): string => req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown'

// `later` keeps the function alive for work done after the answer (Vercel's waitUntil, api/v1.ts).
export type Later = (work: Promise<unknown>) => void

export async function handle(req: Request, env: ServiceEnv, send: typeof fetch = fetch, later: Later = () => {}): Promise<Response> {
    try {
        const requested = pathOf(new URL(req.url))
        if (req.method === 'POST' && requested === '/v1/stripe/webhook') return await stripeWebhook(req, env, send, later)
        if ((req.method === 'POST' || req.method === 'GET') && requested === '/v1/sign-ups/sweep') return await signUpSweep(req, env, send)
        if (req.method === 'POST' && requested === '/v1/hub/events') return await hubEvent(req, env, send, later)
        const pay = requested.match(/^\/v1\/pay(?:\/([^/]+))?$/)
        if (req.method === 'GET' && pay) {
            if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) return payPage(async () => null, pay[1] ?? null)
            return await payPage(upstashCommands({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }, 'unreachable'), pay[1] ?? null, new URL(req.url).searchParams.get('go') === '1')
        }
        if (req.method === 'GET' && requested === '/v1/returned') return returnedPage(new URL(req.url).searchParams, req.headers.get('user-agent') ?? '')
        const screen = requested.match(/^\/v1\/open\/([a-z_]+)$/)?.[1]
        if (req.method === 'GET' && screen) return screenPage(screen)
        // Vercel Cron calls with GET (vercel.json, every 15 minutes); a scheduler may also POST.
        if ((req.method === 'POST' || req.method === 'GET') && requested === '/v1/upgrades/sweep') return await sweep(req, env, send)
        if ((req.method === 'POST' || req.method === 'GET') && requested === '/v1/guide/sweep') return await guideSweep(req, env, send)
        if ((req.method === 'POST' || req.method === 'GET') && requested === '/v1/chief/links/sweep') return await chiefLinkSweep(req, env, send)
        if (req.method === 'POST' && requested === '/v1/collab/person') return await collabQuestion(req, env, send)
        const paused = env.SERVICE_PAUSED ?? 'off'
        if (paused === 'all' || (paused === 'writes' && req.method !== 'GET')) throw new ServiceError('servicePaused', 'Crew Cubed is updating this part of the app. Try again in a few minutes.')
        if (!env.HUB_ORIGIN || !env.ORG_KEY_APP) throw new ServiceError('servicePaused', NOT_SET_UP)
        const config: HubConfig = { origin: env.HUB_ORIGIN, orgKey: env.ORG_KEY_APP, fetch: send }
        const org = orgClient(config)
        const path = pathOf(new URL(req.url))
        const body = req.method === 'GET' || req.method === 'DELETE' ? undefined : await req.json().catch(() => null)
        // A share link's card is read by whoever holds the link, signed in or not.
        const shareCode = path.match(/^\/v1\/shares\/([^/]+)$/)?.[1]
        const pageCode = path.match(/^\/v1\/share-page\/([^/]+)$/)?.[1]
        if (pageCode && req.method === 'GET') {
            const code = decodeURIComponent(pageCode)
            return await sharePage(code, req.headers.get('user-agent') ?? '', () => readShare(shareStore(env, send), { origin: env.HUB_ORIGIN as string, send }, code, addressOf(req)))
        }
        if (shareCode && req.method === 'GET') return jsonResponse(await readShare(shareStore(env, send), { origin: env.HUB_ORIGIN, send }, decodeURIComponent(shareCode), addressOf(req)))

        // The apps ask for these every few seconds: the hub's session and our store, no organization call.
        if (req.method === 'GET' && path === '/v1/chief/requests') {
            const { workspaceId, userId, admin, workspace } = await sessionOf(req, env.HUB_ORIGIN, send)
            if (!admin) return jsonResponse({ admin, workspace, requests: [] })
            const store = requestStore(env, send, workspaceId)
            const { requests, personal } = await waitingRequests(store)
            // The person's own chats are read only while a personal card waits.
            const own = personal ? await personalCards(store, personOf({ origin: env.HUB_ORIGIN, token: bearerOf(req) as string, workspaceId, userId, send })) : []
            return jsonResponse({ admin, workspace, requests: [...requests, ...own].sort((a, b) => a.askedAt - b.askedAt) })
        }

        // The other workspace of the plan (lib/other-workspace.ts). The person's address comes from the hub's own session.
        if (path === '/v1/workspaces/other' && (req.method === 'GET' || req.method === 'POST')) {
            const session = await sessionOf(req, env.HUB_ORIGIN, send)
            await activeWorkspace(org, session.workspaceId)
            const who = { workspaceId: session.workspaceId, email: session.email }
            // Without Stripe or the store there is nothing to show, and nothing to turn on.
            const deps = (() => {
                try {
                    return signUpDeps(env, upgradeDeps(env, org, send), send)
                } catch {
                    return null
                }
            })()
            if (req.method === 'GET') {
                const shown = session.admin ? await otherWorkspace(deps, who) : { state: 'unavailable' as const }
                if (deps) await joinReady(deps, session.userId, shown, () => joinInvited(req, env.HUB_ORIGIN as string, session.workspaceId, send))
                return jsonResponse(shown)
            }
            requireAdmin(session)
            const { answer, checkoutId } = await startOtherWorkspace(deps, who, body)
            if (deps && checkoutId) later(advanceOtherWorkspace(deps, checkoutId).catch(err => console.error('[crew-cubed-service] other workspace: not started', err instanceof Error ? err.message : 'unknown')))
            return jsonResponse(answer, 202)
        }

        const caller = await callerOf(req, env.HUB_ORIGIN, org, send)
        const request = path.match(/^\/v1\/chief\/requests\/([0-9a-f]{32})\/(approve|decline)$/)
        if (request && req.method === 'POST') {
            requireAdmin(caller)
            return jsonResponse(await answerRequest(env, send, caller, bearerOf(req) as string, request[1] as string, request[2] as 'approve' | 'decline'))
        }
        // Work or Personal decides the library (lib/workspace-kind.ts). A store that cannot be asked shows the Work one and installs nothing.
        if (req.method === 'GET' && path === '/v1/catalog') return jsonResponse(await catalog(org, caller.workspaceId, await workspaceKind(env, send, caller.workspaceId).catch((): WorkspaceKind => 'work')))
        if (req.method === 'POST' && path === '/v1/templates/install') return jsonResponse(await installTemplate(org, caller, body, await workspaceKind(env, send, caller.workspaceId)))
        if (req.method === 'PATCH' && path === '/v1/workspace') return jsonResponse(await renameWorkspace(org, caller, body))
        if (req.method === 'GET' && path === '/v1/depts') return jsonResponse(await listDepts(org, caller))
        if (req.method === 'POST' && path === '/v1/depts') return jsonResponse(await createDept(org, caller, body), 201)
        const dept = path.match(/^\/v1\/depts\/([^/]+)$/)?.[1]
        if (dept && req.method === 'PATCH') return jsonResponse(await renameDept(org, caller, decodeURIComponent(dept), body))
        if (dept && req.method === 'DELETE') return jsonResponse(await deleteDept(org, caller, decodeURIComponent(dept)))
        if (path === '/v1/members/depts' && req.method === 'GET') return jsonResponse(await inviteDepts(org, inviteKv(env, send), caller))
        if (path === '/v1/members/depts' && req.method === 'POST') return jsonResponse(await saveInviteDepts(org, inviteKv(env, send), caller, body))
        if (path === '/v1/members/invite' && req.method === 'POST') return jsonResponse(await inviteMember(org, inviteKv(env, send), mailer(env, send), caller, body))
        if (req.method === 'GET' && path === '/v1/abilities') return jsonResponse(await abilities(org, caller))
        if (req.method === 'GET' && path === '/v1/picture-names') return jsonResponse(await pictureNames(org))
        if (req.method === 'GET' && path === '/v1/upgrades') return jsonResponse(await upgradesView(upgradeDeps(env, org, send), caller))
        if (req.method === 'POST' && path === '/v1/upgrades') return jsonResponse(await changeUpgrades(upgradeDeps(env, org, send), caller, body))
        if (req.method === 'POST' && path === '/v1/upgrades/billing') return jsonResponse(await billingPortal(upgradeDeps(env, org, send), caller, body))
        if (req.method === 'POST' && path === '/v1/upgrades/credits') {
            const deps = upgradeDeps(env, org, send)
            return jsonResponse(await buyCredits(deps, caller, body, (await loadRecord(deps.kv, caller.workspaceId)).customerId))
        }
        if (path === '/v1/pins' && (req.method === 'GET' || req.method === 'PUT')) {
            if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) throw new ServiceError('servicePaused', NOT_SET_UP)
            const store = upstashStore({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send })
            if (req.method === 'PUT') return jsonResponse(await storePins(store, caller, body))
            const pins = await getPins(store, caller)
            // Both apps read the pins as they open, so somebody who just joined has their Depts. right away.
            later(giveInviteDepts(org, inviteKv(env, send), caller.workspaceId).catch(err => console.error('[crew-cubed-service] invite depts not given', caller.workspaceId, err instanceof Error ? err.message : err)))
            const kv = upstashCommands({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN, fetch: send }, 'unreachable')
            if (caller.admin && paused === 'off')
                later(
                    giveCrewZone(org, kv, caller, { origin: env.HUB_ORIGIN, token: bearerOf(req) as string, send }, req.headers.get(CREW_CUBED_SERVICE_HEADERS.timeZone))
                        .then(outcome => outcome !== 'notNow' && outcome !== 'noZone' && console.log('[crew-cubed-service] crew time zone', caller.workspaceId, outcome))
                        .catch(err => console.error('[crew-cubed-service] crew time zone not given', caller.workspaceId, err instanceof Error ? err.message : err)),
                )
            // A template's own cube needs a person's session, so it is put on when somebody opens an app (docs/crew-cubed/template-cubes.md).
            if (paused === 'off')
                later(
                    giveTemplateCubes(org, kv, caller, { origin: env.HUB_ORIGIN, token: bearerOf(req) as string, send })
                        .then(outcome => typeof outcome === 'object' && console.log('[crew-cubed-service] template cubes', caller.workspaceId, outcome.dressed, outcome.refused))
                        .catch(err => console.error('[crew-cubed-service] template cubes not given', caller.workspaceId, err instanceof Error ? err.message : err)),
                )
            const rollout = rolloutOf(env)
            if (rollout === null || rollout.has(caller.workspaceId)) {
                later(
                    refreshEmailPage(org, kv, caller, { origin: env.HUB_ORIGIN, token: bearerOf(req) as string, send })
                        .then(outcome => console.log('[crew-cubed-service] email page', caller.workspaceId, outcome))
                        .catch(err =>
                        console.error('[crew-cubed-service] email page not refreshed', caller.workspaceId, err instanceof Error ? err.message : err),
                    ),
                )
            }
            return jsonResponse(pins)
        }
        const member = path.match(/^\/v1\/crew-members\/([^/]+)\/(dept|template|active)$/)
        if (member?.[2] === 'dept' && req.method === 'PATCH') return jsonResponse(await moveCrewMember(org, caller, decodeURIComponent(member[1]), body))
        if (member?.[2] === 'active' && req.method === 'PATCH') return jsonResponse(await switchCrewMember(org, caller, decodeURIComponent(member[1]), body))
        if (member?.[2] === 'template' && req.method === 'POST') return jsonResponse(await saveAsTemplate(org, caller, decodeURIComponent(member[1]), body), 201)
        // [CREW-CUBED] Connecting apps from the phone (docs/crew-cubed/connect-apps.md).
        const signIn = path.match(/^\/v1\/crew-members\/([^/]+)\/sign-in\/([^/]+)$/)
        const session = { origin: env.HUB_ORIGIN, token: bearerOf(req) as string, send }
        if (path === '/v1/workspace/picture' && req.method === 'PUT') return jsonResponse(await changeWorkspacePicture(caller, session, body))
        if (path === '/v1/workspace/time-zone' && req.method === 'GET') return jsonResponse(await readTimeZone(org, caller, session))
        if (path === '/v1/workspace/time-zone' && req.method === 'PUT') return jsonResponse(await changeTimeZone(caller, session, body))
        if (signIn && req.method === 'GET') return jsonResponse(await signInTarget(org, caller, session, decodeURIComponent(signIn[1] as string), decodeURIComponent(signIn[2] as string)))
        if (signIn && req.method === 'POST') return jsonResponse(await markSignedIn(org, caller, session, decodeURIComponent(signIn[1] as string), decodeURIComponent(signIn[2] as string)))
        const vaultSignedIn = path.match(/^\/v1\/vault\/([^/]+)\/signed-in$/)?.[1]
        if (vaultSignedIn && req.method === 'POST') return jsonResponse(await markVaultSignedIn(caller, session, decodeURIComponent(vaultSignedIn)))
        if (path === '/v1/custom-cubes' && req.method === 'POST') return jsonResponse(await readCustomCubes(cubeStore(env, send), caller, body))
        const cubed = path.match(/^\/v1\/crew-members\/([^/]+)\/custom-cube$/)?.[1]
        if (cubed && req.method === 'PUT') return jsonResponse(await saveCustomCube(cubeStore(env, send), caller, session, decodeURIComponent(cubed), body))
        if (cubed && req.method === 'DELETE') return jsonResponse(await takeOffCustomCube(caller, session, decodeURIComponent(cubed)))
        const share = path.match(/^\/v1\/crew-members\/([^/]+)\/share$/)?.[1]
        if (path === '/v1/shares' && req.method === 'POST') return jsonResponse(await wrapShare(org, shareStore(env, send), caller, session, body, env.SHARE_ORIGIN ?? DEFAULT_SHARE_ORIGIN))
        const added = path.match(/^\/v1\/shares\/([^/]+)\/add$/)?.[1]
        if (added && req.method === 'POST') return jsonResponse(await addShare(org, shareStore(env, send), caller, session, decodeURIComponent(added), body))
        if (shareCode && req.method === 'DELETE') return jsonResponse(await revokeShare(shareStore(env, send), caller, session, decodeURIComponent(shareCode)))
        if (share && req.method === 'POST') return jsonResponse(await shareCrewMember(org, shareStore(env, send), caller, session, decodeURIComponent(share), env.SHARE_ORIGIN ?? DEFAULT_SHARE_ORIGIN))
        const copy = path.match(/^\/v1\/crew-members\/([^/]+)\/copy-link$/)?.[1]
        if (copy && req.method === 'POST') return jsonResponse(await copyLink(caller, session, decodeURIComponent(copy)))
        const accounts = path.match(/^\/v1\/crew-members\/([^/]+)\/accounts$/)?.[1]
        if (accounts && req.method === 'POST') return jsonResponse(await lendAccount(org, caller, decodeURIComponent(accounts), body))
        return unknownEndpoint()
    } catch (err) {
        return errorResponse(err)
    }
}

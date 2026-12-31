// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the Crew Cubed service (`apps/crew-cubed-service`, docs/crew-cubed/our-chief.md) and its callers
// agree on: the phone's `/v1` endpoints, phase 1a. The service holds the organization key and does through
// the hub's organization API what Rerun gives an organization's workspaces no Chief of Staff for.
//
// Shipped builds keep these shapes as long as they stay installed: within `v1` a response only gains
// fields, a request never requires what an older build does not send. A break is `/v2` beside `/v1`.
import { z } from 'zod'
import { validTimeZone } from './chat.js'
import { customCubeCodesSchema, readCustomCubesSchema, saveCustomCubeSchema, savedCustomCubeSchema } from './crew-cubed-custom-cube.js'

export const CREW_CUBED_SERVICE_ERROR_CODES = [
    'badInput',
    'unauthenticated',
    'notAdmin',
    'wrongWorkspace',
    'notOurWorkspace',
    'notInCatalog',
    'duplicateDeptName',
    'deptNotFound',
    'deptNotEmpty',
    'crewMemberNotFound',
    'notOrgTeam',
    'alreadyInstalled',
    'cannotSwitchOn',
    'pinsChanged',
    'servicePaused',
    'hubUnavailable',
    'storeUnavailable',
    'notWaitingOnSignIn',
    'signInUnknown',
    'noBoxAccess',
    'hubChanged',
    'notForSale',
    'paymentDeclined',
    'machineTooFull',
    'paymentUnavailable',
    'upgradeInProgress',
    'shareGone',
    'tooManyRequests',
    'planInactive',
    'requestGone',
] as const
export type CrewCubedServiceErrorCode = (typeof CREW_CUBED_SERVICE_ERROR_CODES)[number]

export const crewCubedServiceErrorSchema = z.object({ error: z.object({ code: z.enum(CREW_CUBED_SERVICE_ERROR_CODES), message: z.string() }) })
export type CrewCubedServiceError = z.infer<typeof crewCubedServiceErrorSchema>

export const CREW_CUBED_SERVICE_STATUS: Record<CrewCubedServiceErrorCode, number> = {
    badInput: 400,
    unauthenticated: 401,
    notAdmin: 403,
    wrongWorkspace: 403,
    notOurWorkspace: 403,
    notInCatalog: 404,
    deptNotFound: 404,
    duplicateDeptName: 409,
    deptNotEmpty: 409,
    crewMemberNotFound: 404,
    notOrgTeam: 403,
    alreadyInstalled: 409,
    cannotSwitchOn: 409,
    pinsChanged: 409,
    servicePaused: 503,
    hubUnavailable: 503,
    storeUnavailable: 503,
    notWaitingOnSignIn: 409,
    signInUnknown: 409,
    noBoxAccess: 403,
    hubChanged: 503,
    notForSale: 409,
    paymentDeclined: 402,
    machineTooFull: 409,
    paymentUnavailable: 503,
    upgradeInProgress: 409,
    shareGone: 404,
    tooManyRequests: 429,
    planInactive: 409,
    requestGone: 409,
}

// `skills`: what a Personal template's Crew Member can do, shown as Use Cases. A service from before it sends none.
export const coreCrewMemberSchema = z.object({ name: z.string(), role: z.string(), skills: z.array(z.object({ name: z.string(), description: z.string() })).optional() })

// One template of the Core Crew: one of the organization's own templates every workspace may install.
export const coreCrewTemplateSchema = z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    members: z.array(coreCrewMemberSchema),
    // A picture of the service's catalog/art.json, or null for the default cube.
    art: z.string().nullable(),
})
export type CoreCrewTemplate = z.infer<typeof coreCrewTemplateSchema>

// Our copies of Rerun's library templates (docs/crew-cubed/own-library.md): installed like a Core Crew
// template, shown on the Rerun template's page. Absent from an older service.
export const libraryCopySchema = z.object({ id: z.string(), slug: z.string() })
export type LibraryCopy = z.infer<typeof libraryCopySchema>

// `kind`: Work or Personal (docs/crew-cubed/crew-home-plan.md). `core` holds the Core Crews of a Work workspace, the Home
// Crews of a Personal one. A service from before it sends none: a Work workspace.
// The other workspace of a plan (Work beside Personal, or Personal beside Work): free, turned on once by the person who pays.
// `unavailable`: nothing to show. `none`: it can be turned on. `making`: on its way. `ready`: there, under `workspaceId`.
export const crewCubedOtherWorkspaceSchema = z.object({
    kind: z.enum(['work', 'personal']).optional(),
    other: z.enum(['work', 'personal']).optional(),
    state: z.enum(['unavailable', 'none', 'making', 'ready']),
    workspaceId: z.number().optional(),
    // Its lead and where he lives: Butler in Home Base, Chief in Crew HQ.
    lead: z.string().optional(),
    dept: z.string().optional(),
})
export type CrewCubedOtherWorkspace = z.infer<typeof crewCubedOtherWorkspaceSchema>
// What the new one is called when the person gives it no name, and how long a name may be.
export const OTHER_WORKSPACE_NAMES: Readonly<Record<'work' | 'personal', string>> = { personal: 'My Home', work: 'My Business' }
export const OTHER_WORKSPACE_NAME_MAX = 45
export const crewCubedOtherWorkspaceStartSchema = z.object({ name: z.string().max(200).optional() })

export const coreCrewCatalogSchema = z.object({ kind: z.enum(['work', 'personal']).optional(), core: z.array(coreCrewTemplateSchema), library: z.array(libraryCopySchema).default([]) })
export type CoreCrewCatalog = z.infer<typeof coreCrewCatalogSchema>

// As long as the hub's own settings allow.
export const renameWorkspaceSchema = z.object({ name: z.string().trim().min(1).max(60) })
export const renamedWorkspaceSchema = z.object({ id: z.number(), name: z.string() })
export type RenamedWorkspace = z.infer<typeof renamedWorkspaceSchema>
// A picture in base64; Vercel takes 4.5 MB for the whole request.
export const WORKSPACE_PICTURE_MAX = 4_000_000
export const changeWorkspacePictureSchema = z.object({ image: z.base64().min(1).max(WORKSPACE_PICTURE_MAX) })
// The time zone the whole crew goes by. `zones` is what an admin may pick from.
export const crewTimeZoneSchema = z.object({ timeZone: z.string().max(64).refine(zone => validTimeZone(zone) !== undefined, 'Unknown time zone') })
export type CrewTimeZone = z.infer<typeof crewTimeZoneSchema>
export const crewTimeZoneViewSchema = z.object({ timeZone: z.string().nullable(), zones: z.array(z.string()) })
export type CrewTimeZoneView = z.infer<typeof crewTimeZoneViewSchema>

export const deptNameSchema = z.string().trim().min(1).max(60)

// No `deptId`: the template lands in the workspace's first Dept. (one is made when it has none).
export const installCoreTemplateSchema = z.object({ templateId: z.string().min(1), deptId: z.string().min(1).optional() })
export type InstallCoreTemplate = z.infer<typeof installCoreTemplateSchema>

// `noFreeSlot` names the Crew Members the hub left switched off: the workspace has no free slot for them.
export const installWarningSchema = z.object({ code: z.literal('noFreeSlot'), members: z.array(z.string()) })

export const installedCoreTemplateSchema = z.object({ templateId: z.string(), deptId: z.string(), memberIds: z.array(z.string()), warnings: z.array(installWarningSchema) })
export type InstalledCoreTemplate = z.infer<typeof installedCoreTemplateSchema>

export const deptSchema = z.object({ id: z.string(), name: z.string() })
export type Dept = z.infer<typeof deptSchema>

export const deptListSchema = z.object({ depts: z.array(deptSchema) })
export const newDeptSchema = z.object({ name: deptNameSchema })
export const renameDeptSchema = z.object({ name: deptNameSchema })

export const moveCrewMemberSchema = z.object({ deptId: z.string().min(1) })
export const movedCrewMemberSchema = z.object({ crewMemberId: z.string(), deptId: z.string() })
export type MovedCrewMember = z.infer<typeof movedCrewMemberSchema>

// Switching a Crew Member on or off, for an admin (Jason, 2026-12-15: "we need to be able to switch a crew
// member on by phone too"). Switching on needs a free Crew Member slot on the plan: `cannotSwitchOn` says so.
export const switchCrewMemberSchema = z.object({ on: z.boolean() })
export const switchedCrewMemberSchema = z.object({ crewMemberId: z.string(), on: z.boolean() })
export type SwitchedCrewMember = z.infer<typeof switchedCrewMemberSchema>

// Saving a Crew Member as a template files it in the organization's own library, so only the team of
// the organization that runs the workspace may, as on the desktop.
export const saveAsTemplateSchema = z.object({ name: z.string().trim().min(1).max(80), description: z.string().trim().max(500).optional() })
export const savedTemplateSchema = z.object({ templateId: z.string(), name: z.string() })
export type SavedTemplate = z.infer<typeof savedTemplateSchema>

// The link that hands a copy of a Crew Member to someone signed in to Crew Cubed, as the desktop app's Share makes it.
export const crewMemberCopyLinkSchema = z.object({ url: z.string().url() })
export type CrewMemberCopyLink = z.infer<typeof crewMemberCopyLinkSchema>

// A Crew Member shared on our own address (docs/crew-cubed/designs/own-add-a-copy.md): `crewcubed.com/s/<code>`.
export const crewMemberShareSchema = z.object({ url: z.string().url(), code: z.string() })
export type CrewMemberShare = z.infer<typeof crewMemberShareSchema>

// A share link Rerun's own Share dialog made (the desktop's), handed over to be put on our address.
export const wrapShareSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/) })

// What a share link shows to whoever holds it, before they add the copy. Nothing secret: no keys, no
// sign-ins, no workspace.
export const shareCardSchema = z.object({
    name: z.string(),
    description: z.string(),
    picture: z.string().url().nullable(),
    skills: z.array(z.string()),
    schedules: z.number().int().nonnegative(),
    apps: z.array(z.object({ name: z.string(), icon: z.string().nullable() })),
    keys: z.number().int().nonnegative(),
    signIns: z.number().int().nonnegative(),
    carries: z.object({ memories: z.boolean(), database: z.boolean(), files: z.boolean() }),
})
export type ShareCard = z.infer<typeof shareCardSchema>

export const addShareSchema = z.object({ deptId: z.string().min(1) })
export const addedShareSchema = z.object({ crewMemberId: z.string(), name: z.string(), switchedOn: z.boolean() })
export type AddedShare = z.infer<typeof addedShareSchema>

// What this person may do through the service beyond a workspace admin's actions.
export const serviceAbilitiesSchema = z.object({ orgTeam: z.boolean() })
export type ServiceAbilities = z.infer<typeof serviceAbilitiesSchema>

// The name of each picture of the organization's library, by its id: a Crew Member wears a library
// picture by id alone, and the apps draw it as the cube of that name (its own arms and legs) when it is one.
export const pictureNamesSchema = z.object({ names: z.record(z.string(), z.string()) })
export type PictureNames = z.infer<typeof pictureNamesSchema>

// The Crew Members a person pinned in one workspace, in their order, on every device they use
// (docs/crew-cubed/conversation-order.md). Agent ids only: Chief is put first when a device draws the
// pins, and Rerun's Chief of Staff (`foreman`, `chief-of-staff`) is never stored. An id a device does not
// know is kept, since another device may know it. `version` grows by one on every save: a save names
// the version it started from and is refused with `pinsChanged` when another device saved since.
export const PINS_MAX = 50
export const NEVER_PINNED = ['foreman', 'chief-of-staff'] as const
export const pinIdsSchema = z.array(z.string().min(1).max(64)).max(PINS_MAX)
export const pinListSchema = z.object({ pins: pinIdsSchema, version: z.number().int().min(0) })
export type PinList = z.infer<typeof pinListSchema>
export const savePinsSchema = pinListSchema

// The ids a save stores: each once, in the order given, without the Chief of Staff.
export const cleanPins = (pins: readonly string[]): string[] => [...new Set(pins)].filter(id => !(NEVER_PINNED as readonly string[]).includes(id))

export type PinChange = { kind: 'pin'; id: string } | { kind: 'unpin'; id: string } | { kind: 'order'; ids: string[] }

// One change applied on top of the stored list, so a change made while another device saved can be
// applied again on the newer list. An order keeps the ids it does not name, after the named ones.
export function applyPinChange(pins: readonly string[], change: PinChange): string[] {
    if (change.kind === 'pin') return pins.includes(change.id) ? [...pins] : cleanPins([...pins, change.id]).slice(0, PINS_MAX)
    if (change.kind === 'unpin') return pins.filter(id => id !== change.id)
    const named = change.ids.filter(id => pins.includes(id))
    return cleanPins([...named, ...pins.filter(id => !named.includes(id))])
}

// What the phone needs to connect an app a Crew Member waits on (docs/crew-cubed/connect-apps.md): the
// server to sign in to through the hub's own MCP sign-in, or the workspace's accounts of a paid app to lend.
export const signInTargetSchema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('oauth'), serverName: z.string(), mcpUrl: z.string() }),
    z.object({ kind: z.literal('app'), accounts: z.array(z.object({ id: z.string(), name: z.string(), account: z.string().optional() })) }),
])
export type SignInTarget = z.infer<typeof signInTargetSchema>

export const lendAccountSchema = z.object({ entryId: z.string().min(1) })

// The paid apps whose accounts the phone lends, by catalogue slug (Rerun's APP_INFO in
// apps/ui/lib/apps/catalog.ts). Slack is left out: its accounts cannot be lent (`assertLendable`).
export const CREW_CUBED_LENDABLE_PAID_APPS: Readonly<Record<string, string>> = { 'linkedin-pro': 'linkedin', 'whatsapp-pro': 'whatsapp' }
// Upgrades (docs/crew-cubed/upgrades.md): a bigger machine and AI credits, paid on Stripe by the workspace;
// Pro app places (WhatsApp, LinkedIn) are shown and not sold until the hub can set them. Prices are read from Stripe, never written here.
export const UPGRADE_PRO_APPS = ['whatsapp', 'linkedin', 'slack'] as const
export type UpgradeProApp = (typeof UPGRADE_PRO_APPS)[number]
// Slack and Telegram come with every workspace, with no places to buy (Rerun, 2026-12-30). `slack` stays in the choice
// that shipped apps send and in the offer they read; nothing lists it for sale.
export const isIncludedApp = (app: UpgradeProApp): app is 'slack' => app === 'slack'
export const UPGRADE_MACHINE_SIZES = ['small', 'medium', 'large'] as const
export type UpgradeMachineSize = (typeof UPGRADE_MACHINE_SIZES)[number]
export const UPGRADE_MAX_PLACES = 100

export const proAppPlacesSchema = z.object({
    whatsapp: z.number().int().min(0).max(UPGRADE_MAX_PLACES),
    linkedin: z.number().int().min(0).max(UPGRADE_MAX_PLACES),
    slack: z.number().int().min(0).max(UPGRADE_MAX_PLACES),
})
export type ProAppPlaces = z.infer<typeof proAppPlacesSchema>
export const NO_PRO_APP_PLACES: ProAppPlaces = { whatsapp: 0, linkedin: 0, slack: 0 }

export const upgradeChoiceSchema = z.object({ proApps: proAppPlacesSchema, machineSize: z.enum(UPGRADE_MACHINE_SIZES) })
export type UpgradeChoice = z.infer<typeof upgradeChoiceSchema>
export const NO_UPGRADES: UpgradeChoice = { proApps: NO_PRO_APP_PLACES, machineSize: 'small' }

// `unitCents` null: the price is not set on Stripe, so that line is not for sale.
export const upgradeOfferSchema = z.object({
    currency: z.string(),
    proApps: z.array(z.object({ app: z.enum(UPGRADE_PRO_APPS), unitCents: z.number().int().nullable() })),
    machines: z.array(z.object({ size: z.enum(UPGRADE_MACHINE_SIZES), vcpus: z.number(), memoryGib: z.number(), diskGib: z.number(), unitCents: z.number().int().nullable() })),
})
export type UpgradeOffer = z.infer<typeof upgradeOfferSchema>

// AI credits (docs/crew-cubed/upgrades.md, "AI credits"): packs bought once on Stripe and moved from the
// organization's reserve into the workspace. A pack's Stripe price carries its credits in
// `metadata.crewCubedCredits`; 100 credits = $1 of model spend at the hub.
export const creditPackSchema = z.object({ priceId: z.string(), credits: z.number().int().positive(), cents: z.number().int().positive() })
export type CreditPack = z.infer<typeof creditPackSchema>
export const upgradeCreditsSchema = z.object({
    // What the workspace can still spend this month, in credits; null when the hub did not say.
    left: z.number().int().nullable(),
    // Empty when none is on sale (no price set, or the reserve cannot cover the smallest pack).
    packs: z.array(creditPackSchema),
    // Paid for and not in the workspace yet: the service keeps trying.
    owed: z.number().int().min(0),
})
export type UpgradeCredits = z.infer<typeof upgradeCreditsSchema>
export const buyCreditsSchema = z.object({ priceId: z.string().min(1).max(200) })
export const creditCheckoutSchema = z.object({ url: z.string() })

// `pastDue`: a payment failed and Stripe is trying again; the upgrades stay on until it gives up.
// `settingUp`: paid, and the machine has not reached its paid size yet.
export const UPGRADE_STATUSES = ['none', 'active', 'pastDue', 'settingUp'] as const
export const upgradesViewSchema = z.object({
    forSale: z.boolean(),
    offer: upgradeOfferSchema,
    // What is paid for now, and what the workspace runs on.
    paid: upgradeChoiceSchema,
    running: z.object({ machineSize: z.enum(UPGRADE_MACHINE_SIZES) }),
    status: z.enum(UPGRADE_STATUSES),
    renewsAt: z.string().nullable(),
    // Back to Small at `renewsAt`: the upgrades were taken off and end with the period.
    endsAtPeriodEnd: z.boolean(),
    // A smaller size paid for from the next period: the machine keeps its size until `at` (Jason, 2026-12-15).
    scheduled: z.object({ machineSize: z.enum(UPGRADE_MACHINE_SIZES), at: z.string() }).nullable(),
    canChange: z.boolean(),
    credits: upgradeCreditsSchema,
})
export type UpgradesView = z.infer<typeof upgradesViewSchema>

// `url`: open it to pay (first purchase) or null when the change was charged to the card on file.
export const upgradeCheckoutSchema = z.object({ url: z.string().nullable(), view: upgradesViewSchema })
export type UpgradeCheckout = z.infer<typeof upgradeCheckoutSchema>
// What a choice costs a month at the offer's prices; null when a line it buys is not for sale.
export function upgradeMonthlyCents(offer: UpgradeOffer, choice: UpgradeChoice): number | null {
    let total = offer.machines.find(machine => machine.size === choice.machineSize)?.unitCents ?? null
    if (total === null) return null
    for (const line of offer.proApps) {
        const places = choice.proApps[line.app]
        if (places === 0) continue
        if (line.unitCents === null) return null
        total += places * line.unitCents
    }
    return total
}

export const sameUpgradeChoice = (a: UpgradeChoice, b: UpgradeChoice): boolean => a.machineSize === b.machineSize && UPGRADE_PRO_APPS.every(app => a.proApps[app] === b.proApps[app])

export const billingPortalSchema = z.object({ url: z.string() })

// What Chief asks to add or change, answered by an admin (docs/crew-cubed/designs/chief-approvals.md). The words are the
// service's: an app draws any title and rows, so a new kind of change needs no new app. `long` text opens in full.
export const CHIEF_REQUEST_STATES = ['waiting', 'running', 'done', 'failed', 'unknown', 'declined', 'expired'] as const
export type ChiefRequestState = (typeof CHIEF_REQUEST_STATES)[number]
export const chiefRequestRowSchema = z.object({ label: z.string(), value: z.string(), long: z.boolean() })
export const chiefRequestSchema = z.object({ id: z.string(), kind: z.string(), title: z.string(), rows: z.array(chiefRequestRowSchema), note: z.string(), askedAt: z.number(), expiresAt: z.number() })
export type ChiefRequest = z.infer<typeof chiefRequestSchema>
// Decline All leaves out what tells a Crew Member no: that is said to a card that was read.
export const declinesTogether = (request: Pick<ChiefRequest, 'kind'>): boolean => request.kind !== 'answerApproval'
// The screens of Settings a link of Chief's opens (`<service>/open/<screen>`), by their id in the hosted page.
export const SETTINGS_SCREENS = ['general', 'privacy', 'members', 'roles', 'usage', 'storage', 'audit_log', 'notifications', 'profile', 'security', 'preferences'] as const
export type SettingsScreen = (typeof SETTINGS_SCREENS)[number]

// `admin: false` comes with no requests: only an admin answers them.
export const chiefRequestListSchema = z.object({ admin: z.boolean(), workspace: z.string(), requests: z.array(chiefRequestSchema) })
export type ChiefRequestList = z.infer<typeof chiefRequestListSchema>
export const answeredChiefRequestSchema = z.object({ state: z.enum(CHIEF_REQUEST_STATES), text: z.string() })
export type AnsweredChiefRequest = z.infer<typeof answeredChiefRequestSchema>

// Every call of the phone carries the hub's own session, which the service checks with the hub.
// `timeZone` is the device's, sent with the pins as an app opens.
export const CREW_CUBED_SERVICE_HEADERS = { workspace: 'x-workspace-id', timeZone: 'x-time-zone' } as const

// The zone a device says its person is in, or null: a device on UTC says nothing about where they are.
export function personsTimeZone(sent: string | null): string | null {
    const zone = sent && sent.length <= 64 && !/^(Etc\/|UTC$|GMT|[+-])/i.test(sent) ? validTimeZone(sent) : undefined
    return zone ?? null
}

type ServiceEndpoint = { method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; path: string; body?: z.ZodType; response: z.ZodType | 'none'; admin: boolean }

const endpoint = <const E extends ServiceEndpoint>(e: E): E => e

export const crewCubedServiceApi = {
    catalog: endpoint({ method: 'GET', path: '/v1/catalog', response: coreCrewCatalogSchema, admin: false }),
    otherWorkspace: endpoint({ method: 'GET', path: '/v1/workspaces/other', response: crewCubedOtherWorkspaceSchema, admin: false }),
    startOtherWorkspace: endpoint({ method: 'POST', path: '/v1/workspaces/other', body: crewCubedOtherWorkspaceStartSchema, response: crewCubedOtherWorkspaceSchema, admin: true }),
    renameWorkspace: endpoint({ method: 'PATCH', path: '/v1/workspace', body: renameWorkspaceSchema, response: renamedWorkspaceSchema, admin: true }),
    changeWorkspacePicture: endpoint({ method: 'PUT', path: '/v1/workspace/picture', body: changeWorkspacePictureSchema, response: 'none', admin: true }),
    readTimeZone: endpoint({ method: 'GET', path: '/v1/workspace/time-zone', response: crewTimeZoneViewSchema, admin: false }),
    changeTimeZone: endpoint({ method: 'PUT', path: '/v1/workspace/time-zone', body: crewTimeZoneSchema, response: crewTimeZoneSchema, admin: true }),
    installTemplate: endpoint({ method: 'POST', path: '/v1/templates/install', body: installCoreTemplateSchema, response: installedCoreTemplateSchema, admin: true }),
    listDepts: endpoint({ method: 'GET', path: '/v1/depts', response: deptListSchema, admin: false }),
    createDept: endpoint({ method: 'POST', path: '/v1/depts', body: newDeptSchema, response: deptSchema, admin: true }),
    renameDept: endpoint({ method: 'PATCH', path: '/v1/depts/{deptId}', body: renameDeptSchema, response: deptSchema, admin: true }),
    deleteDept: endpoint({ method: 'DELETE', path: '/v1/depts/{deptId}', response: 'none', admin: true }),
    moveCrewMember: endpoint({ method: 'PATCH', path: '/v1/crew-members/{crewMemberId}/dept', body: moveCrewMemberSchema, response: movedCrewMemberSchema, admin: true }),
    switchCrewMember: endpoint({ method: 'PATCH', path: '/v1/crew-members/{crewMemberId}/active', body: switchCrewMemberSchema, response: switchedCrewMemberSchema, admin: true }),
    saveAsTemplate: endpoint({ method: 'POST', path: '/v1/crew-members/{crewMemberId}/template', body: saveAsTemplateSchema, response: savedTemplateSchema, admin: false }),
    abilities: endpoint({ method: 'GET', path: '/v1/abilities', response: serviceAbilitiesSchema, admin: false }),
    pictureNames: endpoint({ method: 'GET', path: '/v1/picture-names', response: pictureNamesSchema, admin: false }),
    getPins: endpoint({ method: 'GET', path: '/v1/pins', response: pinListSchema, admin: false }),
    savePins: endpoint({ method: 'PUT', path: '/v1/pins', body: savePinsSchema, response: pinListSchema, admin: false }),
    signInTarget: endpoint({ method: 'GET', path: '/v1/crew-members/{crewMemberId}/sign-in/{key}', response: signInTargetSchema, admin: false }),
    markSignedIn: endpoint({ method: 'POST', path: '/v1/crew-members/{crewMemberId}/sign-in/{key}', response: 'none', admin: false }),
    lendAccount: endpoint({ method: 'POST', path: '/v1/crew-members/{crewMemberId}/accounts', body: lendAccountSchema, response: 'none', admin: false }),
    // A cube the customer made (docs/crew-cubed/designs/custom-cubes.md): the codes of the pictures worn, asked by the pictures' ids.
    readCustomCubes: endpoint({ method: 'POST', path: '/v1/custom-cubes', body: readCustomCubesSchema, response: customCubeCodesSchema, admin: false }),
    saveCustomCube: endpoint({ method: 'PUT', path: '/v1/crew-members/{crewMemberId}/custom-cube', body: saveCustomCubeSchema, response: savedCustomCubeSchema, admin: false }),
    takeOffCustomCube: endpoint({ method: 'DELETE', path: '/v1/crew-members/{crewMemberId}/custom-cube', response: 'none', admin: false }),
    copyLink: endpoint({ method: 'POST', path: '/v1/crew-members/{crewMemberId}/copy-link', response: crewMemberCopyLinkSchema, admin: false }),
    shareCrewMember: endpoint({ method: 'POST', path: '/v1/crew-members/{crewMemberId}/share', response: crewMemberShareSchema, admin: false }),
    readShare: endpoint({ method: 'GET', path: '/v1/shares/{code}', response: shareCardSchema, admin: false }),
    wrapShare: endpoint({ method: 'POST', path: '/v1/shares', body: wrapShareSchema, response: crewMemberShareSchema, admin: false }),
    addShare: endpoint({ method: 'POST', path: '/v1/shares/{code}/add', body: addShareSchema, response: addedShareSchema, admin: false }),
    revokeShare: endpoint({ method: 'DELETE', path: '/v1/shares/{code}', response: 'none', admin: false }),
    // An app of the workspace's Vault the phone signed in through the hub's web MCP sign-in (connect-apps.md).
    markVaultSignedIn: endpoint({ method: 'POST', path: '/v1/vault/{entryId}/signed-in', response: 'none', admin: false }),
    getUpgrades: endpoint({ method: 'GET', path: '/v1/upgrades', response: upgradesViewSchema, admin: false }),
    changeUpgrades: endpoint({ method: 'POST', path: '/v1/upgrades', body: upgradeChoiceSchema, response: upgradeCheckoutSchema, admin: true }),
    billingPortal: endpoint({ method: 'POST', path: '/v1/upgrades/billing', response: billingPortalSchema, admin: true }),
    buyCredits: endpoint({ method: 'POST', path: '/v1/upgrades/credits', body: buyCreditsSchema, response: creditCheckoutSchema, admin: true }),
    listChiefRequests: endpoint({ method: 'GET', path: '/v1/chief/requests', response: chiefRequestListSchema, admin: false }),
    approveChiefRequest: endpoint({ method: 'POST', path: '/v1/chief/requests/{requestId}/approve', response: answeredChiefRequestSchema, admin: true }),
    declineChiefRequest: endpoint({ method: 'POST', path: '/v1/chief/requests/{requestId}/decline', response: answeredChiefRequestSchema, admin: true }),
}
export type CrewCubedServiceApi = typeof crewCubedServiceApi

// Dept. names compare as the hub's `boxFor` does: trimmed, case ignored.
export const sameDeptName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

// The Depts. picked for somebody invited (docs/crew-cubed/invite-depts.md): `depts` to pick from, `picks` still waiting.
export const inviteDeptsSchema = z.object({ email: z.string().trim().toLowerCase().max(200).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Write a whole email address.'), deptIds: z.array(z.string().min(1).max(64)).max(200) })
export const savedInviteDeptsSchema = z.object({ email: z.string(), deptIds: z.array(z.string()) })
export type SavedInviteDepts = z.infer<typeof savedInviteDeptsSchema>
export const inviteDeptsViewSchema = z.object({ admin: z.boolean(), depts: z.array(z.object({ id: z.string(), name: z.string() })), picks: z.array(savedInviteDeptsSchema) })
export type InviteDepts = z.infer<typeof inviteDeptsViewSchema>
// An invitation sent by the service, from the phone: null is every Dept., an empty list none.
export const memberInvitationSchema = inviteDeptsSchema.extend({ deptIds: inviteDeptsSchema.shape.deptIds.nullable() })
export const sentInvitationSchema = z.object({ email: z.string(), deptIds: z.array(z.string()).nullable() })
export type SentInvitation = z.infer<typeof sentInvitationSchema>

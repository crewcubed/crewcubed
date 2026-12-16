// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the Crew Cubed service (`apps/crew-cubed-service`, docs/crew-cubed/our-chief.md) and its callers
// agree on: the phone's `/v1` endpoints, phase 1a. The service holds the organization key and does through
// the hub's organization API what Rerun gives an organization's workspaces no Chief of Staff for.
//
// Shipped builds keep these shapes as long as they stay installed: within `v1` a response only gains
// fields, a request never requires what an older build does not send. A break is `/v2` beside `/v1`.
import { z } from 'zod'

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
}

export const coreCrewMemberSchema = z.object({ name: z.string(), role: z.string() })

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

export const coreCrewCatalogSchema = z.object({ core: z.array(coreCrewTemplateSchema), library: z.array(libraryCopySchema).default([]) })
export type CoreCrewCatalog = z.infer<typeof coreCrewCatalogSchema>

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
// apps/ui/lib/apps/catalog.ts). Slack Pro is left out: its accounts cannot be lent (`assertLendable`).
export const CREW_CUBED_LENDABLE_PAID_APPS: Readonly<Record<string, string>> = { 'linkedin-pro': 'linkedin', 'whatsapp-pro': 'whatsapp' }

// Every call of the phone carries the hub's own session, which the service checks with the hub.
export const CREW_CUBED_SERVICE_HEADERS = { workspace: 'x-workspace-id' } as const

type ServiceEndpoint = { method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; path: string; body?: z.ZodType; response: z.ZodType | 'none'; admin: boolean }

const endpoint = <const E extends ServiceEndpoint>(e: E): E => e

export const crewCubedServiceApi = {
    catalog: endpoint({ method: 'GET', path: '/v1/catalog', response: coreCrewCatalogSchema, admin: false }),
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
}
export type CrewCubedServiceApi = typeof crewCubedServiceApi

// Dept. names compare as the hub's `boxFor` does: trimmed, case ignored.
export const sameDeptName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

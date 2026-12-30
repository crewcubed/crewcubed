// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's calls to the Crew Cubed service: the Core Crew catalog, Depts. and installing a Core Crew
// template into one. The shapes are the service's contract (packages/contracts/src/crew-cubed-service.ts).
import { addedShareSchema, answeredChiefRequestSchema, billingPortalSchema, chiefRequestListSchema, coreCrewCatalogSchema, crewMemberShareSchema, crewTimeZoneSchema, crewTimeZoneViewSchema, creditCheckoutSchema, CREW_CUBED_SERVICE_HEADERS, crewCubedServiceErrorSchema, deptListSchema, deptSchema, homeWords, inviteDeptsViewSchema, installedCoreTemplateSchema, movedCrewMemberSchema, pictureNamesSchema, renamedWorkspaceSchema, savedTemplateSchema, sentInvitationSchema, serviceAbilitiesSchema, switchedCrewMemberSchema, upgradeCheckoutSchema, upgradesViewSchema, type CrewTimeZone, type CrewTimeZoneView, type CoreCrewTemplate, type Dept, type AddedShare, type AnsweredChiefRequest, type ChiefRequestList, type CrewMemberShare, type InstalledCoreTemplate, type InviteDepts, type SentInvitation, type MovedCrewMember, type RenamedWorkspace, type SavedTemplate, type ServiceAbilities, shareCardSchema, type ShareCard, type SwitchedCrewMember, type UpgradeCheckout, type UpgradeChoice, type UpgradesView } from '@rerun/contracts'
import { Directory, File, Paths } from 'expo-file-system'
import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '@/auth/AuthProvider'
import { currentLeadKind } from '@/config/crew-cubed-lead'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'
import { deviceTimeZone } from '@/lib/time'

export type ServiceCaller = { accessToken: string; workspaceId: number }

export class ServiceCallError extends Error {
    constructor(
        message: string,
        readonly code: string | null
    ) {
        super(message)
    }
}

type Call = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; timeoutMs?: number }

export async function callService<T>(origin: string, caller: ServiceCaller, path: string, schema: { parse: (value: unknown) => T } | null, { method = 'GET', body, timeoutMs }: Call = {}, send: typeof fetch = fetch): Promise<T> {
    const controller = new AbortController()
    const timer = timeoutMs === undefined ? undefined : setTimeout(() => controller.abort(), timeoutMs)
    const timeZone = deviceTimeZone()
    const res = await send(`${origin}${path}`, {
        method,
        headers: { Accept: 'application/json', Authorization: `Bearer ${caller.accessToken}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(caller.workspaceId), ...(timeZone ? { [CREW_CUBED_SERVICE_HEADERS.timeZone]: timeZone } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        ...(timeoutMs === undefined ? {} : { signal: controller.signal }),
    }).finally(() => clearTimeout(timer))
    if (res.status === 204) return undefined as T
    const payload: unknown = await res.json().catch(() => null)
    if (!res.ok) {
        const failure = crewCubedServiceErrorSchema.safeParse(payload)
        const said = failure.success ? failure.data.error.message : `Crew Cubed answered ${res.status}.`
        throw new ServiceCallError(currentLeadKind() === 'butler' ? homeWords(said) : said, failure.success ? failure.data.error.code : null)
    }
    return schema ? schema.parse(payload) : (payload as T)
}

function origin(): string {
    if (!SERVICE_ORIGIN) throw new ServiceCallError('Crew Cubed is not reachable from this app.', null)
    return SERVICE_ORIGIN
}

export const renameWorkspace = (caller: ServiceCaller, name: string): Promise<RenamedWorkspace> => callService(origin(), caller, '/v1/workspace', renamedWorkspaceSchema, { method: 'PATCH', body: { name } })

export const changeWorkspacePicture = (caller: ServiceCaller, image: string): Promise<void> => callService(origin(), caller, '/v1/workspace/picture', null, { method: 'PUT', body: { image } })

export const readTimeZone = (caller: ServiceCaller): Promise<CrewTimeZoneView> => callService(origin(), caller, '/v1/workspace/time-zone', crewTimeZoneViewSchema)

export const changeTimeZone = (caller: ServiceCaller, timeZone: string): Promise<CrewTimeZone> => callService(origin(), caller, '/v1/workspace/time-zone', crewTimeZoneSchema, { method: 'PUT', body: { timeZone } })

export const listDepts = async (caller: ServiceCaller): Promise<Dept[]> => (await callService(origin(), caller, '/v1/depts', deptListSchema)).depts

export const createDept = (caller: ServiceCaller, name: string): Promise<Dept> => callService(origin(), caller, '/v1/depts', deptSchema, { method: 'POST', body: { name } })

export const renameDept = (caller: ServiceCaller, deptId: string, name: string): Promise<Dept> => callService(origin(), caller, `/v1/depts/${encodeURIComponent(deptId)}`, deptSchema, { method: 'PATCH', body: { name } })

export const deleteDept = (caller: ServiceCaller, deptId: string): Promise<void> => callService(origin(), caller, `/v1/depts/${encodeURIComponent(deptId)}`, null, { method: 'DELETE' })

export const fetchInviteDepts = (caller: ServiceCaller): Promise<InviteDepts> => callService(origin(), caller, '/v1/members/depts', inviteDeptsViewSchema)

// Null is every Dept., an empty list none.
export const sendInvitation = (caller: ServiceCaller, email: string, deptIds: string[] | null): Promise<SentInvitation> => callService(origin(), caller, '/v1/members/invite', sentInvitationSchema, { method: 'POST', body: { email, deptIds } })

export const moveCrewMember = (caller: ServiceCaller, crewMemberId: string, deptId: string): Promise<MovedCrewMember> => callService(origin(), caller, `/v1/crew-members/${encodeURIComponent(crewMemberId)}/dept`, movedCrewMemberSchema, { method: 'PATCH', body: { deptId } })

export const switchCrewMember = (caller: ServiceCaller, crewMemberId: string, on: boolean): Promise<SwitchedCrewMember> => callService(origin(), caller, `/v1/crew-members/${encodeURIComponent(crewMemberId)}/active`, switchedCrewMemberSchema, { method: 'PATCH', body: { on } })

export const shareCrewMember = (caller: ServiceCaller, crewMemberId: string): Promise<CrewMemberShare> => callService(origin(), caller, `/v1/crew-members/${encodeURIComponent(crewMemberId)}/share`, crewMemberShareSchema, { method: 'POST' })

export const readShare = (caller: ServiceCaller, code: string): Promise<ShareCard> => callService(origin(), caller, `/v1/shares/${encodeURIComponent(code)}`, shareCardSchema)

export const addShare = (caller: ServiceCaller, code: string, deptId: string): Promise<AddedShare> => callService(origin(), caller, `/v1/shares/${encodeURIComponent(code)}/add`, addedShareSchema, { method: 'POST', body: { deptId } })

export const saveCrewMemberAsTemplate = (caller: ServiceCaller, crewMemberId: string, name: string): Promise<SavedTemplate> => callService(origin(), caller, `/v1/crew-members/${encodeURIComponent(crewMemberId)}/template`, savedTemplateSchema, { method: 'POST', body: { name } })

const pictureNamesByWorkspace = new Map<number, Promise<Record<string, string>>>()
const knownPictureNames = new Map<number, Record<string, string>>()
const pictureNamesFolder = () => new Directory(Paths.document, 'crew-cubed-picture-names')
const pictureNamesFile = (workspaceId: number) => new File(pictureNamesFolder(), `${workspaceId}.json`)

// The names last seen, kept on the phone: Crew HQ knows a library picture (Chief's) from its first frame,
// instead of guessing a cube until the service answers (Jason, 2026-12-16: Chief had green limbs for 3 s).
function storedPictureNames(workspaceId: number): Record<string, string> {
    const known = knownPictureNames.get(workspaceId)
    if (known) return known
    let names: Record<string, string> = {}
    try {
        const file = pictureNamesFile(workspaceId)
        if (file.exists) {
            const parsed = pictureNamesSchema.shape.names.safeParse(JSON.parse(file.textSync()))
            if (parsed.success) names = parsed.data
        }
    } catch {}
    knownPictureNames.set(workspaceId, names)
    return names
}

function storePictureNames(workspaceId: number, names: Record<string, string>) {
    knownPictureNames.set(workspaceId, names)
    try {
        pictureNamesFolder().create({ intermediates: true, idempotent: true })
        pictureNamesFile(workspaceId).write(JSON.stringify(names))
    } catch {}
}

// The name of each library picture by its id: the names kept on the phone at once, then the service's,
// asked once per workspace and launch. Where there is no service or it did not answer, the kept names stay
// (the next launch asks again).
export function usePictureNames(): Record<string, string> {
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const [fetched, setFetched] = useState<{ workspaceId: number; names: Record<string, string> } | null>(null)
    useEffect(() => {
        if (!SERVICE_ORIGIN || !accessToken || workspaceId === undefined) return
        let live = true
        let asked = pictureNamesByWorkspace.get(workspaceId)
        if (!asked) {
            asked = callService(origin(), { accessToken, workspaceId }, '/v1/picture-names', pictureNamesSchema).then(
                answer => {
                    storePictureNames(workspaceId, answer.names)
                    return answer.names
                },
                () => {
                    pictureNamesByWorkspace.delete(workspaceId)
                    return storedPictureNames(workspaceId)
                },
            )
            pictureNamesByWorkspace.set(workspaceId, asked)
        }
        void asked.then(names => live && setFetched({ workspaceId, names }))
        return () => {
            live = false
        }
    }, [accessToken, workspaceId])
    if (workspaceId === undefined) return NO_NAMES
    return fetched?.workspaceId === workspaceId ? fetched.names : storedPictureNames(workspaceId)
}

const NO_NAMES: Record<string, string> = {}

export const fetchServiceAbilities = (caller: ServiceCaller): Promise<ServiceAbilities> => callService(origin(), caller, '/v1/abilities', serviceAbilitiesSchema)

// No `deptId`: the service puts the template in the workspace's first Dept.
export const installCoreTemplate = (caller: ServiceCaller, templateId: string, deptId?: string): Promise<InstalledCoreTemplate> =>
    callService(origin(), caller, '/v1/templates/install', installedCoreTemplateSchema, { method: 'POST', body: { templateId, deptId } })

// `library`: our copy of a Rerun library template by the Rerun template's slug (docs/crew-cubed/own-library.md).
type CatalogState = { state: 'off' } | { state: 'loading' } | { state: 'error' } | { state: 'ready'; items: CoreCrewTemplate[]; library: Record<string, string> }

let kept: { key: string; items: CoreCrewTemplate[]; library: Record<string, string> } | null = null

// The Core Crew, read once per app run and workspace. `off` when this app has no service to ask.
export function useCoreCrewCatalog(): CatalogState & { reload: () => void } {
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const key = workspaceId != null ? String(workspaceId) : null
    const [catalog, setCatalog] = useState<CatalogState>(() => (!SERVICE_ORIGIN ? { state: 'off' } : kept && kept.key === key ? { state: 'ready', items: kept.items, library: kept.library } : { state: 'loading' }))
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        if (!SERVICE_ORIGIN || !accessToken || workspaceId == null || !key) return
        if (kept?.key === key && attempt === 0) {
            const { items, library } = kept
            setCatalog({ state: 'ready', items, library })
            return
        }
        let current = true
        callService(SERVICE_ORIGIN, { accessToken, workspaceId }, '/v1/catalog', coreCrewCatalogSchema).then(
            ({ core, library: copies }) => {
                const library = Object.fromEntries(copies.map(copy => [copy.slug, copy.id]))
                kept = { key, items: core, library }
                if (current) setCatalog({ state: 'ready', items: core, library })
            },
            () => {
                if (current) setCatalog(previous => (previous.state === 'ready' ? previous : { state: 'error' }))
            }
        )
        return () => {
            current = false
        }
    }, [accessToken, workspaceId, key, attempt])

    const reload = useCallback(() => setAttempt(value => value + 1), [])
    return { ...catalog, reload }
}

// What Chief asks an admin to approve (docs/crew-cubed/designs/chief-approvals.md).
export const fetchChiefRequests = (caller: ServiceCaller): Promise<ChiefRequestList> => callService(origin(), caller, '/v1/chief/requests', chiefRequestListSchema, { timeoutMs: 20_000 })

// A Core Crew unpacks on the machine while the service holds the answer.
const ANSWER_TIMEOUT_MS = 130_000
export const answerChiefRequest = (caller: ServiceCaller, id: string, how: 'approve' | 'decline'): Promise<AnsweredChiefRequest> => callService(origin(), caller, `/v1/chief/requests/${encodeURIComponent(id)}/${how}`, answeredChiefRequestSchema, { method: 'POST', body: {}, timeoutMs: ANSWER_TIMEOUT_MS })

// Upgrades (docs/crew-cubed/upgrades.md): what the workspace pays for, and changing it (admins).
export const fetchUpgrades = (caller: ServiceCaller): Promise<UpgradesView> => callService(origin(), caller, '/v1/upgrades', upgradesViewSchema)

export const changeUpgrades = (caller: ServiceCaller, choice: UpgradeChoice): Promise<UpgradeCheckout> => callService(origin(), caller, '/v1/upgrades', upgradeCheckoutSchema, { method: 'POST', body: choice })

export const openUpgradesBilling = async (caller: ServiceCaller): Promise<string> => (await callService(origin(), caller, '/v1/upgrades/billing', billingPortalSchema, { method: 'POST' })).url

// Stripe's page for the workspace's plan. Where the service finds none, Stripe's own sign-in by email, as on the
// desktop (`BILLING_SIGN_IN`, upgrades-model.ts).
export const BILLING_SIGN_IN = 'https://billing.stripe.com/p/login/6oU7sKeK080og1E2ExaZi01'
export const planBillingUrl = (caller: ServiceCaller): Promise<string> =>
    callService(origin(), caller, '/v1/upgrades/billing', billingPortalSchema, { method: 'POST', body: { plan: true } }).then(
        answer => answer.url,
        () => BILLING_SIGN_IN
    )

// A pack of AI credits, paid once: answers the Stripe page to open.
export const buyUpgradeCredits = async (caller: ServiceCaller, priceId: string): Promise<string> => (await callService(origin(), caller, '/v1/upgrades/credits', creditCheckoutSchema, { method: 'POST', body: { priceId } })).url

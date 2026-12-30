// The organization API makes a workspace without a time zone, so its whole crew goes by UTC, and a schedule keeps the zone
// it was made with. The apps say the device's time zone as they open: an admin's becomes the workspace's when it has none,
// and Chief's check-in without one takes the workspace's (docs/crew-cubed/designs/check-in-time-zone.md). A zone that is
// set is only ever changed by an admin, in Settings.
import { chiefIdOf, CREW_CUBED_SERVICE_HEADERS, crewTimeZoneSchema, personsTimeZone, mobileApi, type CrewTimeZone, type CrewTimeZoneView } from '@rerun/contracts'
import { z } from 'zod'

import { parse } from './handlers.js'
import { callHubAction, hubChanged } from './hub-actions.js'
import type { OrgCall } from './hub.js'
import { requireAdmin, type Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import type { HubSession } from './sign-in.js'

export type ZoneOutcome = 'set' | 'hasOne' | 'noChief' | 'notNow' | 'noZone' | 'notTheirs'

// The name the sign-up installer gives it.
const CHECK_IN = 'Daily check-in'
const AGAIN_SECONDS = 60 * 60
const DONE_SECONDS = 30 * 24 * 60 * 60

const crewList = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish() })) })
const scheduleList = z.object({ schedules: z.array(z.looseObject({ slug: z.string(), name: z.string(), cron: z.string().nullish(), timezone: z.string().nullish() })) })

const memberList = z.object({ members: z.array(z.object({ userId: z.string(), role: z.string() })) })
const workspaceView = z.object({ workspace: z.object({ name: z.string().trim().min(1) }) })
const savedSchema = z.object({ ok: z.literal(true) })
// The hub writes the workspace's time zone on each Crew Member.
const chiefView = z.object({ detail: z.object({ config: z.object({ timezone: z.string().nullable() }) }) })

const tool = (org: OrgCall, workspaceId: number, name: string, body: unknown) => org('runWorkspaceTool', { params: { workspaceId, tool: name }, body, timeoutMs: 45_000 })

async function readHub(hub: HubSession, workspaceId: number, path: string): Promise<unknown> {
    const res = await hub.send(new URL(path, hub.origin), {
        headers: { authorization: `Bearer ${hub.token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(workspaceId) },
        signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`the hub answered ${res.status} for ${path}`)
    return res.json()
}

const chiefOf = async (org: OrgCall, workspaceId: number): Promise<string | null> => chiefIdOf(crewList.parse(await org('listCoworkers', { params: { workspaceId } })).agents)

// The workspace's own, or null. An answer that cannot be read throws: a guess would stay for good.
const workspaceZone = async (hub: HubSession, workspaceId: number, chiefId: string): Promise<string | null> =>
    chiefView.parse(await readHub(hub, workspaceId, mobileApi.getAgent.path.replace('{id}', encodeURIComponent(chiefId)))).detail.config.timezone

// As Save does in Settings, General, which gives the zone to every Crew Member. That form always carries the name too.
async function saveWorkspaceZone(hub: HubSession, workspaceId: number, timezone: string): Promise<void> {
    const { workspace } = workspaceView.parse(await readHub(hub, workspaceId, mobileApi.getMe.path))
    const form = new FormData()
    form.append('name', workspace.name)
    form.append('timezone', timezone)
    const answer = await callHubAction({ ...hub, workspaceId }, 'updateWorkspace', [form], { timeoutMs: 30_000 })
    if (!savedSchema.safeParse(answer).success) throw hubChanged('updateWorkspaceAction did not save the time zone')
}

export async function giveCrewZone(org: OrgCall, kv: KvCommand, caller: Caller, hub: HubSession, sent: string | null): Promise<ZoneOutcome> {
    const device = personsTimeZone(sent)
    if (!device || !caller.admin) return 'noZone'
    const { workspaceId } = caller
    const key = `crewzone:v1:${workspaceId}`
    if (await kv(['GET', key])) return 'notNow'
    // Our own team opens a customer's workspace as an admin of it, but is not in its list of members.
    const { members } = memberList.parse(await org('listWorkspaceMembers', { params: { workspaceId } }))
    if (!members.some(member => member.userId === caller.userId && member.role === 'admin')) return 'notTheirs'
    // One look an hour, whoever opens an app, until the workspace and the check-in have a zone.
    if ((await kv(['SET', key, 'looking', 'NX', 'EX', AGAIN_SECONDS])) !== 'OK') return 'notNow'
    const chiefId = await chiefOf(org, workspaceId)
    if (!chiefId) return 'noChief'
    const own = await workspaceZone(hub, workspaceId, chiefId)
    if (!own) await saveWorkspaceZone(hub, workspaceId, device)
    const { schedules } = scheduleList.parse(await tool(org, workspaceId, 'list_schedules', { agentId: chiefId }))
    const checkIn = schedules.find(schedule => schedule.name === CHECK_IN && schedule.cron)
    const bare = !!checkIn && !checkIn.timezone
    if (bare) await tool(org, workspaceId, 'upsert_schedule', { agentId: chiefId, slug: checkIn.slug, timezone: own ?? device })
    if (checkIn) await kv(['SET', key, 'done', 'EX', DONE_SECONDS])
    return own && !bare ? 'hasOne' : 'set'
}

// Names the time zone database has replaced, which Node still lists: people look for the new ones.
const RENAMED: Record<string, string> = { 'America/Godthab': 'America/Nuuk', 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Europe/Kiev': 'Europe/Kyiv' }
const ZONES = [...new Set(['UTC', ...Intl.supportedValuesOf('timeZone').map(zone => RENAMED[zone] ?? zone)])].sort()

// The phone's list comes from here: its own JavaScript has none.
export async function readTimeZone(org: OrgCall, caller: Caller, hub: HubSession): Promise<CrewTimeZoneView> {
    const chiefId = await chiefOf(org, caller.workspaceId)
    return { timeZone: chiefId ? await workspaceZone(hub, caller.workspaceId, chiefId) : null, zones: ZONES }
}

export async function changeTimeZone(caller: Caller, hub: HubSession, body: unknown): Promise<CrewTimeZone> {
    requireAdmin(caller)
    const { timeZone } = parse(crewTimeZoneSchema, body)
    await saveWorkspaceZone(hub, caller.workspaceId, timeZone)
    return { timeZone }
}

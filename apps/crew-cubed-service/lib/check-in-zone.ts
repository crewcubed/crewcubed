// The organization API makes a workspace without a time zone, and a schedule keeps the zone it was made with: Chief's
// check-in then runs at 9:00 UTC for good. The apps say an admin's time zone as they open, and a check-in with none
// takes the workspace's own, else that one, once (docs/crew-cubed/designs/check-in-time-zone.md). One that has a zone is never touched.
import { chiefIdOf, CREW_CUBED_SERVICE_HEADERS, mobileApi, validTimeZone } from '@rerun/contracts'
import { z } from 'zod'

import type { OrgCall } from './hub.js'
import type { Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import type { HubSession } from './sign-in.js'

export type ZoneOutcome = 'set' | 'hasOne' | 'noCheckIn' | 'notNow' | 'noZone' | 'notTheirs'

// The name the sign-up installer gives it.
const CHECK_IN = 'Daily check-in'
const AGAIN_SECONDS = 60 * 60
const DONE_SECONDS = 30 * 24 * 60 * 60

const crewList = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish() })) })
const scheduleList = z.object({ schedules: z.array(z.looseObject({ slug: z.string(), name: z.string(), cron: z.string().nullish(), timezone: z.string().nullish() })) })

const memberList = z.object({ members: z.array(z.object({ userId: z.string(), role: z.string() })) })
// The hub writes the workspace's time zone on each Crew Member.
const chiefView = z.object({ detail: z.object({ config: z.object({ timezone: z.string().nullable() }) }) })

// A device on UTC says nothing about where its person is.
export function personsZone(sent: string | null): string | null {
    const zone = sent && sent.length <= 64 && !/^(Etc\/|UTC$|GMT|[+-])/i.test(sent) ? validTimeZone(sent) : undefined
    return zone ?? null
}

const tool = (org: OrgCall, workspaceId: number, name: string, body: unknown) => org('runWorkspaceTool', { params: { workspaceId, tool: name }, body, timeoutMs: 45_000 })

// What an admin set in Settings, or null. An answer that cannot be read throws: a guess would stay for good.
async function workspaceZone(hub: HubSession, workspaceId: number, chiefId: string): Promise<string | null> {
    const res = await hub.send(new URL(mobileApi.getAgent.path.replace('{id}', encodeURIComponent(chiefId)), hub.origin), {
        headers: { authorization: `Bearer ${hub.token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(workspaceId) },
        signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`the hub answered ${res.status} for Chief`)
    return chiefView.parse(await res.json()).detail.config.timezone
}

export async function giveCheckInZone(org: OrgCall, kv: KvCommand, caller: Caller, hub: HubSession, sent: string | null): Promise<ZoneOutcome> {
    const device = personsZone(sent)
    if (!device || !caller.admin) return 'noZone'
    const { workspaceId } = caller
    const key = `chiefzone:v1:${workspaceId}`
    if (await kv(['GET', key])) return 'notNow'
    // Our own team opens a customer's workspace as an admin of it, but is not in its list of members.
    const { members } = memberList.parse(await org('listWorkspaceMembers', { params: { workspaceId } }))
    if (!members.some(member => member.userId === caller.userId && member.role === 'admin')) return 'notTheirs'
    // One look an hour, whoever opens an app, until the check-in has a zone.
    if ((await kv(['SET', key, 'looking', 'NX', 'EX', AGAIN_SECONDS])) !== 'OK') return 'notNow'
    const chiefId = chiefIdOf(crewList.parse(await org('listCoworkers', { params: { workspaceId } })).agents)
    if (!chiefId) return 'noCheckIn'
    const { schedules } = scheduleList.parse(await tool(org, workspaceId, 'list_schedules', { agentId: chiefId }))
    const checkIn = schedules.find(schedule => schedule.name === CHECK_IN && schedule.cron)
    if (!checkIn) return 'noCheckIn'
    if (!checkIn.timezone) {
        const timezone = (await workspaceZone(hub, workspaceId, chiefId)) ?? device
        await tool(org, workspaceId, 'upsert_schedule', { agentId: chiefId, slug: checkIn.slug, timezone })
    }
    await kv(['SET', key, 'done', 'EX', DONE_SECONDS])
    return checkIn.timezone ? 'hasOne' : 'set'
}

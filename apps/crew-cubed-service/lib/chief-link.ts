// Chief's tool link in every workspace (docs/crew-cubed/chief-powers.md, "Token"): a secret address of our MCP
// door, kept in the workspace's Vault and lent to Chief alone. A sweep every 15 minutes gives one to each workspace the
// rollout names, and replaces those issued before CHIEF_LINK_ROTATE_BEFORE.
//
// The link record, not the token's own, decides which token works: a workspace has one live token, and issuing a
// new one ends the old. A link somebody took out of the Vault, or away from Chief, stays gone.
//
// The address is the secret, so a link lives a day, and one lent to anybody but Chief is replaced.
import { createHash, randomBytes } from 'node:crypto'
import { chiefIdOf } from '@rerun/contracts'
import { z } from 'zod'

import { HubBusy, type OrgCall } from './hub.js'
import type { Redis } from './redis.js'

export const tokenKey = (token: string) => `chieftok:v1:${tokenHash(token)}`
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')
const hashKey = (hash: string) => `chieftok:v1:${hash}`
const linkKey = (workspaceId: number) => `chieflink:v1:${workspaceId}`
const waitKey = (workspaceId: number) => `chieflink:v1:wait:${workspaceId}`
const lockKey = (workspaceId: number) => `chieflink:v1:lock:${workspaceId}`

// Two names, because one Crew Member cannot hold two servers of the same name while a new link replaces an old one.
export const LINK_NAMES = ['Crew Cubed tools', 'Crew Cubed tools 2'] as const
const isOurs = (entry: { kind: string; name: string }) => entry.kind === 'mcp' && (LINK_NAMES as readonly string[]).includes(entry.name)

const LOCK_SECONDS = 180
const DAY_SECONDS = 24 * 60 * 60
const LINK_LIFE_SECONDS = DAY_SECONDS
// How long past that a link stays while Chief works, so his turn is not cut.
const WORKING_SECONDS = DAY_SECONDS
// How long the sweep leaves alone a workspace it could do nothing for, so it cannot hold up the ones after it.
const RETRY_SECONDS = 6 * 60 * 60
const VISITS_PER_RUN = 15
// Each new link is a handful of hub calls, one of which dials our own door.
const ISSUES_PER_RUN = 5
// The hub dials the address before it answers.
const ADD_TIMEOUT_MS = 45_000

// `pending`: a token being added. The hub calls our door with it before the record can name it live.
const linkRecord = z.object({
    chiefId: z.string(),
    entryId: z.string().nullable(),
    hash: z.string().nullable(),
    pending: z.string().nullable(),
    issuedAt: z.number(),
    checkedAt: z.number(),
    takenBack: z.boolean(),
    // `createAgent` was switched off on this Chief: it would build a Crew Member no admin saw. Once: an admin may undo it.
    ownCreateOff: z.boolean().optional(),
})
type LinkRecord = z.infer<typeof linkRecord>

const crewAnswer = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish(), created_at: z.string().nullish(), status: z.string().nullish() })) })
const vaultEntry = z.looseObject({ id: z.string(), kind: z.string(), name: z.string(), status: z.string(), sharedWithAll: z.boolean(), coworkers: z.array(z.looseObject({ id: z.string() })) })
const vaultAnswer = z.union([z.looseObject({ available: z.literal(true), entries: z.array(vaultEntry), coworkers: z.array(z.looseObject({ id: z.string() })) }), z.looseObject({ available: z.literal(false) })])
const workspacePage = z.object({ data: z.array(z.looseObject({ id: z.number(), status: z.string(), machine: z.string() })), nextCursor: z.string().nullable() })

async function readLink(redis: Redis, workspaceId: number): Promise<LinkRecord | null> {
    const raw = await redis(['GET', linkKey(workspaceId)])
    if (typeof raw !== 'string') return null
    // An unreadable record throws: the door then refuses, and the sweep reports the workspace as failed.
    return linkRecord.parse(JSON.parse(raw))
}

export const linkedChiefId = async (redis: Redis, workspaceId: number): Promise<string | null> => (await readLink(redis, workspaceId))?.chiefId ?? null

const writeLink = (redis: Redis, workspaceId: number, link: LinkRecord) => redis(['SET', linkKey(workspaceId), JSON.stringify(link)])

// Asked by the door on every request. With no record, no token works.
export async function tokenIsLive(redis: Redis, workspaceId: number, token: string): Promise<boolean> {
    const link = await readLink(redis, workspaceId)
    if (!link) return false
    const hash = tokenHash(token)
    return link.hash === hash || link.pending === hash
}

export type LinkOutcome = 'current' | 'issued' | 'takenBack' | 'noChief' | 'noVault' | 'locked' | 'working'

const renewBefore = (nowSeconds: number, settings: LinkSettings) => Math.max(settings.rotateBefore, nowSeconds - LINK_LIFE_SECONDS)

export type LinkSettings = { serviceOrigin: string; rotateBefore: number }

export async function ensureChiefLink(org: OrgCall, redis: Redis, workspaceId: number, nowSeconds: number, settings: LinkSettings): Promise<LinkOutcome> {
    const lock = randomBytes(12).toString('hex')
    if ((await redis(['SET', lockKey(workspaceId), lock, 'NX', 'EX', LOCK_SECONDS])) !== 'OK') return 'locked'
    try {
        const tool = (name: string, body: unknown, timeoutMs?: number) => org('runWorkspaceTool', { params: { workspaceId, tool: name }, body, timeoutMs })
        const link = await readLink(redis, workspaceId)
        const crew = crewAnswer.parse(await org('listCoworkers', { params: { workspaceId } })).agents
        // The Chief we know stays the one while he is listed: a newcomer with his name or description gets nothing.
        // At first sight the oldest is him: a duplicate keeps his description, and the hub lists the newest first.
        const oldestFirst = [...crew].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
        const chiefId = chiefIdOf(oldestFirst, link?.chiefId)
        if (!chiefId) {
            if (link?.hash) {
                await writeLink(redis, workspaceId, { ...link, hash: null, pending: null, issuedAt: 0 })
                await redis(['DEL', hashKey(link.hash)])
            }
            return 'noChief'
        }
        const vault = vaultAnswer.parse(await tool('list_vault', {}))
        if (!vault.available) return 'noVault'
        // The hub answers with nobody in it when it could not read the crew: that is not an admin taking the link back.
        if (!vault.coworkers.some(coworker => coworker.id === chiefId)) throw new Error('The Vault did not list Chief')
        const ours = vault.entries.filter(entry => isOurs(entry) || entry.id === link?.entryId)
        const dropStrays = async (keepId: string) => {
            for (const stray of ours.filter(entry => entry.id !== keepId)) await tool('delete_vault_entry', { entryId: stray.id, confirm: true })
        }

        if (link && link.chiefId === chiefId) {
            if (link.takenBack) return 'takenBack'
            if (link.hash) {
                const entry = ours.find(candidate => candidate.id === link.entryId)
                if (!entry || !(entry.sharedWithAll || entry.coworkers.some(holder => holder.id === chiefId))) {
                    await writeLink(redis, workspaceId, { ...link, hash: null, pending: null, checkedAt: nowSeconds, takenBack: true })
                    await redis(['DEL', hashKey(link.hash)])
                    return 'takenBack'
                }
                const chiefsAlone = !entry.sharedWithAll && entry.coworkers.every(holder => holder.id === chiefId)
                if (chiefsAlone && link.issuedAt >= renewBefore(nowSeconds, settings)) {
                    await dropStrays(entry.id)
                    if (!link.ownCreateOff) await switchOwnCreateOff(org, workspaceId, chiefId)
                    await writeLink(redis, workspaceId, { ...link, pending: null, checkedAt: nowSeconds, ownCreateOff: true })
                    return 'current'
                }
                const working = crew.find(member => member.id === chiefId)?.status === 'working'
                if (chiefsAlone && working && link.issuedAt >= renewBefore(nowSeconds, settings) - WORKING_SECONDS && link.issuedAt >= settings.rotateBefore) return 'working'
            }
        }

        const name = LINK_NAMES.find(candidate => !vault.entries.some(entry => entry.kind === 'mcp' && entry.name === candidate))
        // Both names taken: a run that stopped half way left one. Clear every stray but the live link, and start over at the next sweep.
        if (!name) {
            await dropStrays(link?.entryId ?? '')
            throw new Error('Both link names were taken')
        }

        const token = randomBytes(32).toString('base64url')
        const hash = tokenHash(token)
        await redis(['SET', hashKey(hash), JSON.stringify({ workspaceId })])
        await writeLink(redis, workspaceId, { ...(link ?? { entryId: null, hash: null, issuedAt: 0, takenBack: false }), chiefId, pending: hash, checkedAt: 0 })
        let entry: z.infer<typeof vaultEntry>
        try {
            entry = vaultEntry.parse(await tool('add_vault_entry', { kind: 'mcp', name, url: `${settings.serviceOrigin}/mcp/v1/${token}`, agentIds: [chiefId] }, ADD_TIMEOUT_MS))
        } catch (err) {
            // What the hub kept, if anything, holds a dead address; the next run clears it.
            await redis(['DEL', hashKey(hash)])
            if (link) await writeLink(redis, workspaceId, { ...link, pending: null, checkedAt: 0 })
            else await redis(['DEL', linkKey(workspaceId)])
            throw err
        }
        const issued = { chiefId, entryId: entry.id, hash, pending: null, issuedAt: nowSeconds, checkedAt: nowSeconds, takenBack: false }
        const createOff = link?.chiefId === chiefId && link.ownCreateOff === true
        await writeLink(redis, workspaceId, { ...issued, ownCreateOff: createOff })
        if (link?.hash) await redis(['DEL', hashKey(link.hash)])
        await dropStrays(entry.id)
        if (!createOff) {
            await switchOwnCreateOff(org, workspaceId, chiefId)
            await writeLink(redis, workspaceId, { ...issued, ownCreateOff: true })
        }
        return 'issued'
    } finally {
        // Only our own lock: a run past its time must not free the next one's.
        if ((await redis(['GET', lockKey(workspaceId)])) === lock) await redis(['DEL', lockKey(workspaceId)])
    }
}

const switchOwnCreateOff = (org: OrgCall, workspaceId: number, chiefId: string) => org('updateCoworker', { params: { workspaceId, coworkerId: chiefId }, body: { tools: { createAgent: false } } })

// Which workspaces have the tools that change the crew (CHIEF_CREW_ROLLOUT, as CHIEF_LINK_ROLLOUT; unset reaches nobody).
export const hasCrewTools = (env: { CHIEF_CREW_ROLLOUT?: string }, workspaceId: number): boolean => {
    const rollout = linkRolloutOf(env.CHIEF_CREW_ROLLOUT)
    return rollout === 'all' || rollout.has(workspaceId)
}

// Who tries the newest tools and rules: named in both, as those tools stand on the crew ones.
export function nextRolloutOf(env: { CHIEF_CREW_ROLLOUT?: string; CHIEF_NEXT_ROLLOUT?: string }): LinkRollout {
    const [crew, next] = [linkRolloutOf(env.CHIEF_CREW_ROLLOUT), linkRolloutOf(env.CHIEF_NEXT_ROLLOUT)]
    if (crew === 'all') return next
    return next === 'all' ? crew : new Set([...next].filter(id => crew.has(id)))
}

// The newest tools and Chief's latest rules, for the workspaces that try them first (CHIEF_NEXT_ROLLOUT); a crew one too.
export const hasNextTools = (env: { CHIEF_CREW_ROLLOUT?: string; CHIEF_NEXT_ROLLOUT?: string }, workspaceId: number): boolean => {
    const rollout = nextRolloutOf(env)
    return rollout === 'all' || rollout.has(workspaceId)
}

// CHIEF_LINK_ROTATE_BEFORE in seconds, NaN when it is no date.
export const rotateBefore = (env: { CHIEF_LINK_ROTATE_BEFORE?: string }): number => (env.CHIEF_LINK_ROTATE_BEFORE ? Date.parse(env.CHIEF_LINK_ROTATE_BEFORE) / 1000 : 0)
// What a leaked link asked for is void too. An unreadable date voids everything.
export const voidBefore = (env: { CHIEF_LINK_ROTATE_BEFORE?: string }): number => (Number.isNaN(rotateBefore(env)) ? Number.POSITIVE_INFINITY : rotateBefore(env))

// Unset reaches nobody: a link hands a customer's Chief new powers, so each rollout step is asked for.
export type LinkRollout = ReadonlySet<number> | 'all'

export function linkRolloutOf(value: string | undefined): LinkRollout {
    if (value?.trim() === 'all') return 'all'
    return new Set((value ?? '').split(',').map(id => id.trim()).filter(id => /^\d+$/.test(id)).map(Number))
}

export type LinkSweep = { visited: number; outcomes: Partial<{ [key in LinkOutcome | 'failed' | 'busy']: number }>; more: boolean }

export async function sweepChiefLinks(org: OrgCall, redis: Redis, nowSeconds: number, rollout: LinkRollout, settings: LinkSettings): Promise<LinkSweep> {
    const sweep: LinkSweep = { visited: 0, outcomes: {}, more: false }
    if (rollout !== 'all' && rollout.size === 0) return sweep
    let issues = 0
    let cursor: string | null = null
    do {
        const page = workspacePage.parse(await org('listWorkspaces', { query: cursor ? { cursor } : {} }))
        for (const workspace of page.data) {
            if (rollout !== 'all' && !rollout.has(workspace.id)) continue
            if (workspace.status !== 'active' || workspace.machine !== 'running') continue
            if (issues >= ISSUES_PER_RUN || sweep.visited >= VISITS_PER_RUN) return { ...sweep, more: true }
            const outcome = await visit(org, redis, workspace.id, nowSeconds, settings)
            if (outcome === 'notDue') continue
            sweep.visited += 1
            sweep.outcomes[outcome] = (sweep.outcomes[outcome] ?? 0) + 1
            if (outcome === 'busy') return { ...sweep, more: true }
            if (outcome === 'issued' || outcome === 'failed') issues += 1
        }
        cursor = page.nextCursor
    } while (cursor)
    return sweep
}

async function visit(org: OrgCall, redis: Redis, workspaceId: number, nowSeconds: number, settings: LinkSettings): Promise<LinkOutcome | 'failed' | 'busy' | 'notDue'> {
    try {
        const link = await readLink(redis, workspaceId)
        const settled = link && !link.pending && (link.ownCreateOff || !link.hash) && nowSeconds - link.checkedAt < DAY_SECONDS
        if (settled && (link.takenBack || (link.hash && link.issuedAt >= renewBefore(nowSeconds, settings)))) return 'notDue'
        if ((await redis(['EXISTS', waitKey(workspaceId)])) === 1) return 'notDue'
        const outcome = await ensureChiefLink(org, redis, workspaceId, nowSeconds, settings)
        if (outcome === 'noChief' || outcome === 'noVault') await redis(['SET', waitKey(workspaceId), outcome, 'EX', RETRY_SECONDS])
        return outcome
    } catch (err) {
        if (err instanceof HubBusy) return 'busy'
        await redis(['SET', waitKey(workspaceId), 'failed', 'EX', RETRY_SECONDS]).catch(() => {})
        // The name only: a hub message may quote the address, which is the secret.
        console.error('[crew-cubed-service] chief link: workspace not given its link', workspaceId, err instanceof Error ? err.name : 'unknown')
        return 'failed'
    }
}

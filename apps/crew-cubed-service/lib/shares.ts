// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Crew Member shared on our own address, `crewcubed.com/s/<code>` (docs/crew-cubed/designs/own-add-a-copy.md).
// The copy itself is Rerun's share link, made with the person's session (lib/copy-link.ts): it carries no
// memories, database or files. The service keeps, under a code of its own, Rerun's token and the picture the
// Crew Member wears, which Rerun's link leaves out. The card is read live from Rerun each time, so a link
// revoked there stops showing at once.
import { addShareSchema, agentSharePreviewSchema, wrapShareSchema, type AddedShare, type CrewMemberShare, type ShareCard } from '@rerun/contracts'
import { z } from 'zod'

import { copyLink } from './copy-link.js'
import { ServiceError } from './errors.js'
import { parse } from './handlers.js'
import type { OrgCall } from './hub.js'
import { callHubAction, hubChanged } from './hub-actions.js'
import type { Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import type { HubSession } from './sign-in.js'

const SHARE_PREFIX = 'shares:v1:'
const READS_PREFIX = 'shares:v1:reads:'
// Rerun's token → our code, so the same Rerun link always gets the same address.
const TOKEN_PREFIX = 'shares:v1:token:'
const SHARE_LIFE_SECONDS = 30 * 24 * 60 * 60
const CODE_LENGTH = 32
const CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const CODE_PATTERN = /^[A-Za-z0-9]{32}$/
const RERUN_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/
const READS_PER_MINUTE = 60

const GONE = 'This link no longer works. Ask whoever sent it for a new one.'
// A first copy unpacks the snapshot on the machine, which can take a while.
const ADD_TIMEOUT_MS = 120_000

const refusalSchema = z.object({ ok: z.literal(false), error: z.string(), code: z.string().optional() })

// Since 2026-12-29 a Rerun link carries one or several coworkers. The answers of before, about one, are read as
// a list of one: the hub changes apart from this service, and may go back to an older build.
const addedSchema = z.union([
    z.object({ ok: z.literal(true), agentIds: z.array(z.string()).min(1), names: z.array(z.string()).min(1), inactive: z.number() }),
    z.object({ ok: z.literal(true), agentId: z.string(), agentName: z.string(), inactive: z.boolean() }).transform(one => ({ agentIds: [one.agentId], names: [one.agentName], inactive: one.inactive ? 1 : 0 })),
])
const sharedSchema = z.looseObject({ agentId: z.string().nullable() })
const sharesSchema = z.object({
    ok: z.literal(true),
    shares: z.array(
        z
            .looseObject({ id: z.string(), url: z.string(), coworkers: z.array(sharedSchema).optional(), sourceAgentId: z.string().nullish() })
            .transform(({ id, url, coworkers, sourceAgentId }) => ({ id, url, crewMemberIds: coworkers ? coworkers.map(coworker => coworker.agentId) : [sourceAgentId ?? null] })),
    ),
})
const cardsSchema = z.union([z.object({ coworkers: z.array(agentSharePreviewSchema).min(1) }).transform(link => link.coworkers), agentSharePreviewSchema.transform(card => [card])])

const pictureSchema = z.object({ id: z.string(), url: z.string() })
const storedShareSchema = z.object({ token: z.string(), picture: pictureSchema.nullable(), workspaceId: z.number(), crewMemberId: z.string(), madeBy: z.string() })
export type StoredShare = z.infer<typeof storedShareSchema>

const crewList = z.object({ agents: z.array(z.looseObject({ id: z.string(), look: z.looseObject({ image: pictureSchema.optional() }).nullish() })) })

export async function shareCrewMember(org: OrgCall, kv: KvCommand, caller: Caller, hub: HubSession, crewMemberId: string, shareOrigin: string): Promise<CrewMemberShare> {
    const { url } = await copyLink(caller, hub, crewMemberId)
    const token = new URL(url).searchParams.get('share')
    if (!token || !RERUN_TOKEN_PATTERN.test(token)) throw hubChanged('createAgentShareAction answered a link without a share token')
    const stored: StoredShare = { token, picture: await pictureOf(org, caller.workspaceId, crewMemberId), workspaceId: caller.workspaceId, crewMemberId, madeBy: caller.userId }
    return keepShare(kv, stored, shareOrigin)
}

// The desktop's Share is Rerun's own dialog, where the sharer picks what travels: the link it made is put on
// our address. Only a link of the person's own workspace is taken, found in its list of share links with the
// person's session, which also says which Crew Member it copies.
export async function wrapShare(org: OrgCall, kv: KvCommand, caller: Caller, hub: HubSession, body: unknown, shareOrigin: string): Promise<CrewMemberShare> {
    const { token } = parse(wrapShareSchema, body)
    const links = sharesSchema.safeParse(await callHubAction({ origin: hub.origin, token: hub.token, workspaceId: caller.workspaceId, send: hub.send }, 'listAgentShares', []))
    if (!links.success) throw hubChanged('listAgentSharesAction answered without `shares`')
    const share = links.data.shares.find(candidate => tokenOf(candidate.url) === token)
    const crewMemberId = share?.crewMemberIds[0]
    if (!crewMemberId) throw new ServiceError('shareGone', GONE)
    // One picture is kept per link: a link of several Crew Members shows none rather than one of them.
    const picture = share.crewMemberIds.length === 1 ? await pictureOf(org, caller.workspaceId, crewMemberId) : null
    const stored: StoredShare = { token, picture, workspaceId: caller.workspaceId, crewMemberId, madeBy: caller.userId }
    return keepShare(kv, stored, shareOrigin)
}

async function keepShare(kv: KvCommand, stored: StoredShare, shareOrigin: string): Promise<CrewMemberShare> {
    const known = await kv(['GET', TOKEN_PREFIX + stored.token])
    const code = typeof known === 'string' && CODE_PATTERN.test(known) && typeof (await kv(['GET', SHARE_PREFIX + known])) === 'string' ? known : newCode()
    await kv(['SET', SHARE_PREFIX + code, JSON.stringify(stored), 'EX', SHARE_LIFE_SECONDS])
    await kv(['SET', TOKEN_PREFIX + stored.token, code, 'EX', SHARE_LIFE_SECONDS])
    return { url: new URL(`/s/${code}`, shareOrigin).toString(), code }
}

// No sign-in: the code is the capability. Rate limited per address, so codes cannot be tried in bulk.
export async function readShare(kv: KvCommand, hub: Pick<HubSession, 'origin' | 'send'>, code: string, address: string): Promise<ShareCard> {
    await countRead(kv, address)
    const stored = await storedShare(kv, code)
    const answer = await callHubAction({ origin: hub.origin, send: hub.send }, 'getSharedAgent', [stored.token])
    if (answer === null) throw new ServiceError('shareGone', GONE)
    const read = cardsSchema.safeParse(answer)
    if (!read.success) throw hubChanged('getSharedAgentAction answered a card the service does not read')
    const cards = read.data
    const apps = new Map(cards.flatMap(card => card.connectors).map(app => [app.slug, app]))
    return {
        name: listed(cards.map(card => card.agent.name)),
        description: cards.length === 1 ? cards[0].agent.description : '',
        picture: stored.picture ? absolute(stored.picture.url, hub.origin) : null,
        skills: [...new Set(cards.flatMap(card => card.agent.skills).map(skill => skill.name))],
        schedules: total(cards.map(card => card.agent.schedules.length)),
        apps: [...apps.values()].map(app => ({ name: app.name, icon: app.icon ? absolute(app.icon, hub.origin) : null })),
        keys: total(cards.map(card => card.envKeyCount)),
        signIns: total(cards.map(card => card.mcpAuthCount)),
        carries: {
            memories: cards.some(card => card.include.memories),
            database: cards.some(card => card.include.database),
            files: cards.some(card => card.include.files),
        },
    }
}

const listed = (names: string[]) => new Intl.ListFormat('en').format(names)
const total = (counts: number[]) => counts.reduce((sum, count) => sum + count, 0)

export async function storedShare(kv: KvCommand, code: string): Promise<StoredShare> {
    if (!CODE_PATTERN.test(code)) throw new ServiceError('shareGone', GONE)
    const raw = await kv(['GET', SHARE_PREFIX + code])
    const parsed = typeof raw === 'string' ? storedShareSchema.safeParse(JSON.parse(raw)) : null
    if (!parsed?.success) throw new ServiceError('shareGone', GONE)
    return parsed.data
}

async function countRead(kv: KvCommand, address: string): Promise<void> {
    const key = `${READS_PREFIX}${address}:${Math.floor(Date.now() / 60_000)}`
    const reads = Number(await kv(['INCR', key]))
    if (reads === 1) await kv(['EXPIRE', key, 120])
    if (reads > READS_PER_MINUTE) throw new ServiceError('tooManyRequests', 'Too many tries. Wait a minute and open the link again.')
}

async function pictureOf(org: OrgCall, workspaceId: number, crewMemberId: string): Promise<StoredShare['picture']> {
    const crew = crewList.safeParse(await org('listCoworkers', { params: { workspaceId } }))
    if (!crew.success) return null
    return crew.data.agents.find(agent => agent.id === crewMemberId)?.look?.image ?? null
}

// A picture of the app's own base images is an address on the hub (`/coworker-images/…`).
function absolute(url: string, origin: string): string | null {
    try {
        const resolved = new URL(url, origin)
        return resolved.protocol === 'https:' || resolved.protocol === 'http:' ? resolved.toString() : null
    } catch {
        return null
    }
}

function newCode(): string {
    const limit = 256 - (256 % CODE_ALPHABET.length)
    let code = ''
    while (code.length < CODE_LENGTH) {
        for (const byte of crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2))) {
            if (byte < limit && code.length < CODE_LENGTH) code += CODE_ALPHABET[byte % CODE_ALPHABET.length]
        }
    }
    return code
}

// Adds the copy to one of the person's Depts. Rerun's own action checks, with their session, that they may add
// Crew Members there and that their workspace's plan is active. The picture Rerun's link leaves out is put
// back afterwards: a library picture of the organization, valid in every Crew Cubed workspace.
export async function addShare(org: OrgCall, kv: KvCommand, caller: Caller, hub: HubSession, code: string, body: unknown): Promise<AddedShare> {
    const { deptId } = parse(addShareSchema, body)
    const stored = await storedShare(kv, code)
    const answer = await callHubAction({ origin: hub.origin, token: hub.token, workspaceId: caller.workspaceId, send: hub.send }, 'installSharedAgent', [{ token: stored.token, spaceId: deptId }], { timeoutMs: ADD_TIMEOUT_MS })
    const added = addedSchema.safeParse(answer)
    if (!added.success) throw refusalOf(answer)
    const { agentIds, names, inactive } = added.data
    if (stored.picture) {
        await org('updateCoworker', { params: { workspaceId: caller.workspaceId, coworkerId: agentIds[0] }, body: { imageId: stored.picture.id } }).catch((err: unknown) =>
            console.error('[crew-cubed-service] the copy kept the default picture', caller.workspaceId, err instanceof Error ? err.message : err),
        )
    }
    return { crewMemberId: agentIds[0], name: listed(names), switchedOn: inactive === 0 }
}

// Only whoever made the link, in the workspace it was made in, ends it: Rerun's link is revoked, then our code.
export async function revokeShare(kv: KvCommand, caller: Caller, hub: HubSession, code: string): Promise<void> {
    const stored = await storedShare(kv, code)
    if (stored.workspaceId !== caller.workspaceId || stored.madeBy !== caller.userId) throw new ServiceError('noBoxAccess', 'Only whoever made this link can end it.')
    const session = { origin: hub.origin, token: hub.token, workspaceId: caller.workspaceId, send: hub.send }
    const links = sharesSchema.safeParse(await callHubAction(session, 'listAgentShares', []))
    if (!links.success) throw hubChanged('listAgentSharesAction answered without `shares`')
    const share = links.data.shares.find(candidate => tokenOf(candidate.url) === stored.token)
    if (share) {
        const revoked = z.object({ ok: z.literal(true) }).safeParse(await callHubAction(session, 'revokeAgentShare', [share.id]))
        if (!revoked.success) throw refusalOf(revoked)
    }
    await kv(['DEL', SHARE_PREFIX + code])
    await kv(['DEL', TOKEN_PREFIX + stored.token])
}

const tokenOf = (url: string): string | null => {
    try {
        return new URL(url).searchParams.get('share')
    } catch {
        return null
    }
}

// Rerun's refusals name Boxes and coworkers: each is said again in our words.
function refusalOf(answer: unknown): ServiceError {
    const refusal = refusalSchema.safeParse(answer)
    if (!refusal.success) return hubChanged('installSharedAgentAction answered in a shape the service does not read')
    const { code, error } = refusal.data
    if (code === 'shareLinkGone') return new ServiceError('shareGone', GONE)
    if (code === 'noActivePlan' || code === 'managedWorkspacePaused') return new ServiceError('planInactive', 'Your workspace’s plan isn’t active, so it can’t add Crew Members right now.')
    if (code === 'spaceNotFound' || code === 'boxNotFound') return new ServiceError('deptNotFound', 'This Dept. no longer exists.')
    if (!code && /access|denied|permission|forbidden/i.test(error)) return new ServiceError('noBoxAccess', 'You can’t add Crew Members to this Dept.')
    console.error('[crew-cubed-service] a share was refused', code ?? 'no code')
    return new ServiceError('hubUnavailable', 'Crew Cubed could not add this Crew Member. Try again in a moment.')
}

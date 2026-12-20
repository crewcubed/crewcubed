// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Crew Member shared on our own address, `crewcubed.com/s/<code>` (docs/crew-cubed/designs/own-add-a-copy.md).
// The copy itself is Rerun's share link, made with the person's session (lib/copy-link.ts): it carries no
// memories, database or files. The service keeps, under a code of its own, Rerun's token and the picture the
// Crew Member wears, which Rerun's link leaves out. The card is read live from Rerun each time, so a link
// revoked there stops showing at once.
import { agentSharePreviewSchema, type CrewMemberShare, type ShareCard } from '@rerun/contracts'
import { z } from 'zod'

import { copyLink } from './copy-link.js'
import { ServiceError } from './errors.js'
import type { OrgCall } from './hub.js'
import { callHubAction, hubChanged } from './hub-actions.js'
import type { Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import type { HubSession } from './sign-in.js'

const SHARE_PREFIX = 'shares:v1:'
const READS_PREFIX = 'shares:v1:reads:'
const SHARE_LIFE_SECONDS = 30 * 24 * 60 * 60
const CODE_LENGTH = 32
const CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const CODE_PATTERN = /^[A-Za-z0-9]{32}$/
const RERUN_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/
const READS_PER_MINUTE = 60

const GONE = 'This link no longer works. Ask whoever sent it for a new one.'

const pictureSchema = z.object({ id: z.string(), url: z.string() })
const storedShareSchema = z.object({ token: z.string(), picture: pictureSchema.nullable(), workspaceId: z.number(), crewMemberId: z.string(), madeBy: z.string() })
export type StoredShare = z.infer<typeof storedShareSchema>

const crewList = z.object({ agents: z.array(z.looseObject({ id: z.string(), look: z.looseObject({ image: pictureSchema.optional() }).nullish() })) })

export async function shareCrewMember(org: OrgCall, kv: KvCommand, caller: Caller, hub: HubSession, crewMemberId: string, shareOrigin: string): Promise<CrewMemberShare> {
    const { url } = await copyLink(caller, hub, crewMemberId)
    const token = new URL(url).searchParams.get('share')
    if (!token || !RERUN_TOKEN_PATTERN.test(token)) throw hubChanged('createAgentShareAction answered a link without a share token')
    const stored: StoredShare = { token, picture: await pictureOf(org, caller.workspaceId, crewMemberId), workspaceId: caller.workspaceId, crewMemberId, madeBy: caller.userId }
    const code = newCode()
    await kv(['SET', SHARE_PREFIX + code, JSON.stringify(stored), 'EX', SHARE_LIFE_SECONDS])
    return { url: new URL(`/s/${code}`, shareOrigin).toString(), code }
}

// No sign-in: the code is the capability. Rate limited per address, so codes cannot be tried in bulk.
export async function readShare(kv: KvCommand, hub: Pick<HubSession, 'origin' | 'send'>, code: string, address: string): Promise<ShareCard> {
    await countRead(kv, address)
    const stored = await storedShare(kv, code)
    const answer = await callHubAction({ origin: hub.origin, send: hub.send }, 'getSharedAgent', [stored.token])
    if (answer === null) throw new ServiceError('shareGone', GONE)
    const preview = agentSharePreviewSchema.safeParse(answer)
    if (!preview.success) throw hubChanged('getSharedAgentAction answered a card the service does not read')
    const { agent, connectors, envKeyCount, mcpAuthCount, include } = preview.data
    return {
        name: agent.name,
        description: agent.description,
        picture: stored.picture ? absolute(stored.picture.url, hub.origin) : null,
        skills: agent.skills.map(skill => skill.name),
        schedules: agent.schedules.length,
        apps: connectors.map(app => ({ name: app.name, icon: app.icon ? absolute(app.icon, hub.origin) : null })),
        keys: envKeyCount,
        signIns: mcpAuthCount,
        carries: include,
    }
}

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

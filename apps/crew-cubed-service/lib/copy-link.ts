// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's Share hands over the same link as the desktop app's: a copy of the Crew Member for whoever opens
// it signed in to Crew Cubed (docs/crew-cubed/share-a-crew-member.md). Rerun's phone API has no route that
// makes one, so the hub's own action makes it, with the person's session: the action checks they may share
// this Crew Member and that their plan has share links.
import type { CrewMemberCopyLink } from '@rerun/contracts'
import { z } from 'zod'

import { ServiceError } from './errors.js'
import { callHubAction, hubChanged } from './hub-actions.js'
import type { Caller } from './identity.js'
import type { HubSession } from './sign-in.js'

// The phone never sends memories, the Crew Member's database or its files: only its setup travels.
const NOTHING_EXTRA = { memories: false, database: false, files: false }
// A first link takes a snapshot of the Crew Member off its machine, which can take a while.
const SNAPSHOT_TIMEOUT_MS = 120_000

const answerSchema = z.union([z.object({ ok: z.literal(true), url: z.string() }), z.object({ ok: z.literal(false), error: z.string() })])

// The hub took one `agentId` until 2026-12-29 and takes `agentIds` since: each ignores the other's field.
export async function copyLink(caller: Caller, hub: HubSession, crewMemberId: string): Promise<CrewMemberCopyLink> {
    if (!z.string().uuid().safeParse(crewMemberId).success) throw new ServiceError('crewMemberNotFound', 'This Crew Member is not in your workspace.')
    const answer = answerSchema.safeParse(
        await callHubAction({ origin: hub.origin, token: hub.token, workspaceId: caller.workspaceId, send: hub.send }, 'createAgentShare', [{ agentId: crewMemberId, agentIds: [crewMemberId], include: NOTHING_EXTRA }], { timeoutMs: SNAPSHOT_TIMEOUT_MS }),
    )
    if (!answer.success) throw hubChanged('createAgentShareAction answered without `ok`')
    if (!answer.data.ok) throw new ServiceError('noBoxAccess', answer.data.error)
    const url = shareUrlOf(answer.data.url)
    if (!url) throw hubChanged('createAgentShareAction answered a link that is not a share link')
    return { url }
}

function shareUrlOf(raw: string): string | null {
    try {
        const url = new URL(raw)
        return url.protocol === 'https:' && url.searchParams.has('share') ? url.toString() : null
    } catch {
        return null
    }
}

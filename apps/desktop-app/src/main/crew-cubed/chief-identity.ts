// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Who Chief is in each workspace, for the parts of the desktop app that only have the dock's list (pins,
// Recent, the hosted page's pin, the local shell pages). That list carries no description, so a renamed
// Chief would be lost; the hub's agent list does, and is read once per workspace and again whenever its
// Crew Members change (crew-cubed-chief.ts). A failed read leaves the name rule in charge.

import { chiefIdOf, type CoworkerDockState } from '@rerun/contracts'
import { hubGet, onDockState, readAgents, resolveWorkspace, type HubFetcher } from '../crew-blocks/data'
import { serverOrigin } from '../server'
import { hubSessionFetch } from './hub-session'

const SETTLE_MS = 1_500

const known = new Map<string, string | null>()
const seen = new Map<string, string>()
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | null = null

export function knownChiefId(workspaceKey: string | null | undefined): string | null {
    return workspaceKey ? (known.get(workspaceKey) ?? null) : null
}

export function onChiefLearnt(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

// From any agent list that carries descriptions: Crew HQ's read calls this too.
export function learnChief(workspaceKey: string, agents: readonly { id: string; name: string; description?: string | null }[]): void {
    const chiefId = chiefIdOf(agents)
    if (known.has(workspaceKey) && known.get(workspaceKey) === chiefId) return
    known.set(workspaceKey, chiefId)
    for (const listener of listeners) listener()
}

async function read(workspaceKey: string): Promise<void> {
    const origin = serverOrigin()
    if (!origin) return
    const fetcher = hubSessionFetch(origin) as unknown as HubFetcher
    const workspaces = await hubGet(fetcher, origin, '/api/v1/workspaces', null)
    const workspaceId = workspaces.status === 'ok' ? resolveWorkspace(workspaceKey, workspaces.body) : null
    if (!workspaceId) return
    const agents = await hubGet(fetcher, origin, '/api/v1/agents', workspaceId)
    if (agents.status === 'ok') learnChief(workspaceKey, readAgents(agents.body))
}

function onDock(state: CoworkerDockState): void {
    const key = state?.workspaceKey
    if (!key) return
    const ids = state.coworkers.map((coworker) => coworker.id).sort().join(',')
    if (seen.get(key) === ids) return
    seen.set(key, ids)
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
        timer = null
        read(key).catch(() => seen.delete(key))
    }, SETTLE_MS)
}

onDockState(onDock)

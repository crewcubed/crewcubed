// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What Crew HQ draws: the Boxes and agents the hub lists for the workspace the main window shows,
// read through the main window's own session, and the live moods the main window publishes for the
// coworker dock. Crew HQ only ever sends GET requests to the hub.

import { chiefIdOf, COWORKER_DOCK_FOREMAN_ID, parseCoworkerLook, type CoworkerDockState, type CoworkerLook } from '@rerun/contracts'
import { chiefLookOf, lookOf } from '../../shared/crew-blocks/looks'
import { CHIEF_ID, type ChiefSeat, type PictureKind, type Snapshot, type SnapshotAgent, type SnapshotBox } from '../../shared/crew-blocks/types'
import { pictureAddress, pictureKindOf } from './pictures'

export type HubFetcher = (url: string, init: { method: 'GET'; headers: Record<string, string>; credentials: 'include' }) => Promise<Response>

export type HubAnswer = { status: 'ok'; body: unknown } | { status: 'signed-out' } | { status: 'failed' }

const WORKSPACE_HEADER = 'x-workspace-id'
const MAX_ITEMS = 500

// The one way Crew HQ talks to the hub. GET only, by construction: there is no other method here.
export async function hubGet(fetcher: HubFetcher, origin: string, path: string, workspaceId: string | null): Promise<HubAnswer> {
    if (!path.startsWith('/api/v1/')) return { status: 'failed' }
    const headers: Record<string, string> = { accept: 'application/json' }
    if (workspaceId) headers[WORKSPACE_HEADER] = workspaceId
    try {
        const response = await fetcher(`${origin}${path}`, { method: 'GET', headers, credentials: 'include' })
        if (response.status === 401) return { status: 'signed-out' }
        if (!response.ok) return { status: 'failed' }
        return { status: 'ok', body: await response.json() }
    } catch {
        return { status: 'failed' }
    }
}

const text = (value: unknown, max = 200): string | null => (typeof value === 'string' && value ? value.slice(0, max) : null)

export function readBoxes(body: unknown): SnapshotBox[] {
    if (!Array.isArray(body)) return []
    const boxes: SnapshotBox[] = []
    for (const raw of body.slice(0, MAX_ITEMS)) {
        if (!raw || typeof raw !== 'object') continue
        const { id, name, createdAt } = raw as Record<string, unknown>
        const boxId = text(id, 100)
        if (boxId) boxes.push({ id: boxId, name: text(name), createdAt: text(createdAt, 40) })
    }
    return boxes
}

export type ListedAgent = { id: string; name: string; boxId: string; status: string | null; disabled: boolean; picture: string | null; pictureKind: PictureKind; templateId: string | null; look: CoworkerLook | null; description: string | null }

function imageRef(value: unknown): { id: string | null; url: string | null } | null {
    if (!value || typeof value !== 'object') return null
    const { id, url } = value as Record<string, unknown>
    return { id: text(id, 64), url: text(url, 500) }
}

// Field by field, so a status or a look added to the hub after this build never hides an agent.
export function readAgents(body: unknown): ListedAgent[] {
    if (!Array.isArray(body)) return []
    const agents: ListedAgent[] = []
    for (const raw of body.slice(0, MAX_ITEMS)) {
        if (!raw || typeof raw !== 'object') continue
        const { id, name, spaceId, status, disabledAt, look, templateId, description } = raw as Record<string, unknown>
        const agentId = text(id, 100)
        const boxId = text(spaceId, 100)
        if (!agentId || !boxId) continue
        // The picture is read field by field: an eye or a colour added to the hub after this build
        // fails the whole look's schema, and must not take the picture with it.
        const fields = look && typeof look === 'object' ? (look as Record<string, unknown>) : {}
        const image = imageRef(fields.image)
        agents.push({
            id: agentId,
            name: text(name) ?? agentId,
            boxId,
            status: text(status, 40),
            disabled: disabledAt !== null && disabledAt !== undefined,
            picture: image?.url ?? null,
            pictureKind: pictureKindOf(image?.id ?? null, imageRef(fields.upload)?.id ?? null),
            templateId: text(templateId, 100),
            look: parseCoworkerLook(look),
            description: text(description, 1000),
        })
    }
    return agents
}

// The workspace the dock data names, as the id the hub wants in its workspace header. The dock's
// key is the workspace's id (spike S2); a key that isn't one is matched against the list, and a
// member of a single workspace needs no key at all.
export function resolveWorkspace(dockKey: string | null | undefined, workspaces: unknown): string | null {
    const list = Array.isArray(workspaces) ? workspaces.filter((w): w is Record<string, unknown> => !!w && typeof w === 'object' && typeof (w as Record<string, unknown>).id === 'number') : []
    if (dockKey) {
        const byId = list.find((w) => String(w.id) === dockKey)
        if (byId) return String(byId.id)
        const byName = list.find((w) => w.name === dockKey || w.slug === dockKey)
        if (byName) return String(byName.id)
        if (/^\d+$/.test(dockKey) && list.length === 0) return dockKey
    }
    return list.length === 1 ? String(list[0].id) : null
}

export function workspaceNameOf(workspaces: unknown, id: string): string | null {
    const found = Array.isArray(workspaces) ? workspaces.find((w) => !!w && typeof w === 'object' && String((w as Record<string, unknown>).id) === id) : null
    const name = found ? (found as Record<string, unknown>).name : null
    return typeof name === 'string' && name.trim() ? name : null
}

// Whether the workspace has Rerun's Chief of Staff, from /api/v1/me. An organization's workspace has
// none; an answer without the field, or no answer, keeps him, as the main app does.
export function hasChiefOfStaff(me: unknown): boolean {
    const workspace = me && typeof me === 'object' ? (me as Record<string, unknown>).workspace : null
    return !(workspace && typeof workspace === 'object' && (workspace as Record<string, unknown>).chiefOfStaff === false)
}

// Without Rerun's Chief of Staff, our Chief (Crew Cubed's install; found by its description, then its name)
// takes Crew HQ's top floor.
export function chiefSeatOf(withChiefOfStaff: boolean, agents: readonly SnapshotAgent[], foremanMood: string | undefined): ChiefSeat | null {
    if (withChiefOfStaff) return { agentId: CHIEF_ID, status: chiefLookOf(foremanMood) }
    const chiefId = chiefIdOf(agents)
    const chief = agents.find((agent) => agent.id === chiefId)
    return chief ? { agentId: chief.id, status: chief.status } : null
}

// The snapshot, with the dock's live moods merged in. Picture addresses are absolute and still
// http(s): the main process swaps them for data: URLs before they reach the window.
export function snapshotFrom(workspaceId: string, workspaceName: string | null, boxes: SnapshotBox[], agents: ListedAgent[], dock: CoworkerDockState, hubOrigin: string, pending: number, withChiefOfStaff = true, now = new Date()): Snapshot {
    const moods = new Map((dock?.coworkers ?? []).map((coworker) => [coworker.id, coworker.mood as string]))
    const shown: SnapshotAgent[] = agents.map((agent, index) => ({
        id: agent.id,
        name: agent.name,
        boxId: agent.boxId,
        createdOrder: index,
        status: lookOf(agent.status, moods.get(agent.id), agent.disabled),
        disabled: agent.disabled,
        pictureUrl: pictureAddress(agent.picture, hubOrigin),
        pictureTile: null,
        pictureKind: agent.pictureKind,
        cube: null,
        templateId: agent.templateId,
        look: agent.look,
        description: agent.description,
    }))
    return { workspaceId, workspaceName, boxes, agents: shown, chief: chiefSeatOf(withChiefOfStaff, shown, moods.get(COWORKER_DOCK_FOREMAN_ID)), pending, fetchedAt: now.toISOString(), note: null }
}

export function withMoods(snapshot: Snapshot, agents: ListedAgent[], dock: CoworkerDockState): Snapshot {
    const moods = new Map((dock?.coworkers ?? []).map((coworker) => [coworker.id, coworker.mood as string]))
    const byId = new Map(agents.map((agent) => [agent.id, agent]))
    const shown = snapshot.agents.map((agent) => ({ ...agent, status: lookOf(byId.get(agent.id)?.status, moods.get(agent.id), agent.disabled) }))
    return { ...snapshot, agents: shown, chief: snapshot.chief ? chiefSeatOf(snapshot.chief.agentId === CHIEF_ID, shown, moods.get(COWORKER_DOCK_FOREMAN_ID)) : null }
}

// The dock data, as the main window last published it. Called from coworker-dock.ts (a marked line)
// on every publication, and with null when the main window shows no workspace any more.
let dockState: CoworkerDockState = null
const dockListeners = new Set<(state: CoworkerDockState) => void>()

// Runs inside Rerun's publish(): it only stores the state, and Crew HQ reacts on a later tick, so
// its work (or a throw) never delays or breaks the dock.
let notifying = false
export function crewBlocksDockState(state: CoworkerDockState): void {
    dockState = state
    if (notifying || dockListeners.size === 0) return
    notifying = true
    setImmediate(() => {
        notifying = false
        for (const listener of dockListeners) {
            try {
                listener(dockState)
            } catch {
                // A Crew HQ failure stays in Crew HQ.
            }
        }
    })
}

export function latestDockState(): CoworkerDockState {
    return dockState
}

export function onDockState(listener: (state: CoworkerDockState) => void): () => void {
    dockListeners.add(listener)
    return () => dockListeners.delete(listener)
}

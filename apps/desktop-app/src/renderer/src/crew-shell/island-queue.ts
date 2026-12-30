// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What opens the island: what a coworker of the workspace shown said since that workspace was opened. The page outlives
// a switch from Work to Home, so nothing of the workspace left behind may stay, nor what already waited in the new one.
import type { CoworkerDockNote } from '@rerun/contracts'

// The main window's clock and the hub's may differ by this much.
const CLOCK_SKEW_MS = 5_000
const REQUEST_STATUSES = new Set(['awaiting_approval', 'awaiting_question'])
// Crew Collab starts each message it sends a coworker with its room, and a chat is titled after its first message.
const ROOM = /^\[room [^\]]*\]?\s*/i

export type IslandQueue = { workspaceKey: string | undefined; since: number; seen: ReadonlySet<string>; queue: readonly CoworkerDockNote[] }

export const isRequest = (note: CoworkerDockNote): boolean => REQUEST_STATUSES.has(note.status)

// A long title is cut inside the tag, which leaves nothing to show.
export const titleOf = (note: CoworkerDockNote): string => note.title.replace(ROOM, '') || 'Crew Collab'

// An answer to a room shows in the room.
const opensIsland = (note: CoworkerDockNote): boolean => isRequest(note) || (note.status === 'done' && !ROOM.test(note.title))

const keyOf = (note: CoworkerDockNote) => `${note.id}@${note.updatedAt ?? ''}`

export const emptyQueue = (workspaceKey: string | undefined, now: number): IslandQueue => ({ workspaceKey, since: now, seen: new Set(), queue: [] })

export function takeNotes(before: IslandQueue, workspaceKey: string | undefined, notes: readonly CoworkerDockNote[], now: number): IslandQueue {
    const current = before.workspaceKey === workspaceKey ? before : { ...emptyQueue(workspaceKey, now), seen: before.seen }
    const arrivals = notes.filter((note) => opensIsland(note) && !current.seen.has(keyOf(note)) && note.updatedAt !== null && Date.parse(note.updatedAt) >= current.since - CLOCK_SKEW_MS)
    const kept = current.queue.filter((entry) => !arrivals.some((note) => note.id === entry.id))
    const all = [...arrivals.filter(isRequest), ...kept.filter(isRequest), ...kept.filter((note) => !isRequest(note)), ...arrivals.filter((note) => !isRequest(note))]
    return { ...current, seen: new Set([...current.seen, ...notes.map(keyOf)]), queue: all }
}

export const without = (state: IslandQueue, id: string): IslandQueue => ({ ...state, queue: state.queue.filter((entry) => entry.id !== id) })

// Requests before finished runs, a request only while it still waits, and only from somebody in the crew shown.
export function currentNote({ queue }: IslandQueue, notes: readonly CoworkerDockNote[], crew: { has: (agentId: string) => boolean }): CoworkerDockNote | null {
    for (const queued of queue) {
        const note = isRequest(queued) ? notes.find((entry) => entry.id === queued.id && isRequest(entry)) : queued
        if (note && crew.has(note.agentId)) return note
    }
    return null
}

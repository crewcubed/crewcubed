// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The shapes Crew Campus passes between the main process and its window. Only ids, names already
// on screen and statuses: nothing here is written to the hub.

import { HQ_CHIEF_OF_STAFF_ID, HQ_STATUSES, type CoworkerLook, type HqStatus } from '@rerun/contracts'
import type { TakeMeThere } from './actions'
import type { WindowState } from './motion'
import type { CrewView, ViewStatus } from './views'

export type { WindowState }

export type StatusLook = HqStatus

export const STATUS_LOOKS: readonly StatusLook[] = HQ_STATUSES

export type SnapshotBox = { id: string; name: string | null; createdAt: string | null }

// How an agent is drawn: its library picture as a cut-out, its uploaded picture flat in its seat,
// or its cube buddy drawn from `look` when it has neither (or its picture can't be read).
export type PictureKind = 'cutout' | 'upload' | 'buddy'

// `createdOrder`: the agent's place in the hub's list, which the hub sorts by creation date.
// `status`: the look already worked out from the agent list and the dock's live mood (looks.ts).
// `pictureUrl` (256 px, for the card) and `pictureTile` (128 px, for the 3D atlas) are data: URLs
// by the time the window gets them.
export type SnapshotAgent = {
    id: string
    name: string
    boxId: string
    createdOrder: number
    status: StatusLook
    disabled: boolean
    pictureUrl: string | null
    pictureTile: string | null
    pictureKind: PictureKind
    // The index in CUBE_NAMES of the cube picture it wears, when known: Crew HQ clips that cube's body.
    cube: number | null
    templateId: string | null
    look: CoworkerLook | null
}

export type Snapshot = {
    workspaceId: string
    // For Crew HQ's roof sign; null when the hub gave none (and on an empty snapshot).
    workspaceName: string | null
    boxes: SnapshotBox[]
    agents: SnapshotAgent[]
    // Who sits on Crew HQ's top floor: Rerun's Chief of Staff (CHIEF_ID) where the workspace has one,
    // else the coworker named Chief that Crew Cubed installs. null when there is neither.
    chief: ChiefSeat | null
    // Requests waiting on a person across the workspace, from the conversations overview.
    pending: number
    fetchedAt: string
    // Why the town is empty or stale, for the line under it. null when all is well.
    note: 'signed-out' | 'no-workspace' | 'unreachable' | null
}

// The key of the centre building, Crew HQ.
export const HQ_KEY = 'hq'

// The Chief of Staff's id in the town: the same one the dock data gives him.
export const CHIEF_ID = HQ_CHIEF_OF_STAFF_ID

export type ChiefSeat = { agentId: string; status: StatusLook }

// One agent calling another, read from the origin the hub records on the conversation it opened.
// `fromAgentId` is null when the hub names the caller without an id the town knows (the Chief, an
// agent since removed): its courier starts in Crew HQ's mail room.
export type Handoff = { key: string; fromAgentId: string | null; fromName: string | null; toAgentId: string; at: string }

export type WindowStatus = { state: WindowState; onBattery: boolean }

// The IPC the Blocks window gets from its preload, and nothing else.
export type CrewBlocksApi = {
    snapshot(): Promise<Snapshot | null>
    onSnapshot(callback: (snapshot: Snapshot | null) => void): () => void
    onHandoffs(callback: (handoffs: Handoff[]) => void): () => void
    onWindowStatus(callback: (status: WindowStatus) => void): () => void
    openAgent(agentId: string): void
    takeMeThere(destination: TakeMeThere): void
    locale(): Promise<string>
    // Conversation view or Crew Campus view of the main window; for Crew Campus and the bar above the page.
    view(): Promise<ViewStatus>
    onView(callback: (status: ViewStatus) => void): () => void
    setView(view: CrewView): void
    // The divider between the chat and Crew Campus, dragged to this screen x; `done` saves it.
    dragDivider(screenX: number, done: boolean): void
}

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The one input of the Crew HQ model, built by an adapter in each app, and the rules both apps share:
// the status of a Crew Member, who is Chief, and which Dept. is his. Pure: no clock, no request.

import { chiefIdOf } from './crew-cubed-chief.js'
import type { CoworkerLook } from './coworker-look.js'

export type HqStatus = 'working' | 'waiting' | 'error' | 'idle' | 'offline'

export const HQ_STATUSES: readonly HqStatus[] = ['working', 'waiting', 'error', 'idle', 'offline']

// The id Crew HQ gives Rerun's Chief of Staff, who is no Crew Member: the one the desktop dock uses.
export const HQ_CHIEF_OF_STAFF_ID = 'chief-of-staff'

export type HqDept = { id: string; name: string | null; createdAt: string | null }

// `status` comes from hqStatusOf. `order`: the place in the hub's list, which is creation order.
export type HqMember = {
    id: string
    name: string
    deptId: string | null
    status: HqStatus
    order: number
    picture: string | null
    look: CoworkerLook | null
    // The hub's description, by which a renamed Chief is still found (crew-cubed-chief.ts).
    description?: string | null
}

// `chiefOfStaff` is null when the workspace has none; his status is only ever working or idle.
// `healthy`: the data on screen can be trusted (no failed read, machine not away).
export type HqInput = {
    workspaceName: string | null
    depts: readonly HqDept[]
    members: readonly HqMember[]
    chiefOfStaff: { status: HqStatus } | null
    healthy: boolean
    setId: string
}

export type HqChief = { id: string; isChiefOfStaff: boolean; status: HqStatus }

// The status word of the list, or the live mood when there is one. A switched-off Crew Member is
// always offline; a word the rule does not know is idle.
export function hqStatusOf(listStatus: string | null | undefined, liveMood: string | null | undefined, switchedOff: boolean): HqStatus {
    if (switchedOff) return 'offline'
    switch (liveMood ?? listStatus) {
        case 'working':
            return 'working'
        case 'waiting':
        case 'waiting_human':
            return 'waiting'
        case 'error':
            return 'error'
        case 'asleep':
        case 'offline':
            return 'offline'
        default:
            return 'idle'
    }
}

export function hqChiefOfStaffStatusOf(liveMood: string | null | undefined): HqStatus {
    return liveMood === 'working' ? 'working' : 'idle'
}

export function hqDeptOrder(a: { createdAt: string | null; id: string }, b: { createdAt: string | null; id: string }): number {
    if (a.createdAt !== b.createdAt) {
        if (a.createdAt === null) return 1
        if (b.createdAt === null) return -1
        return a.createdAt < b.createdAt ? -1 : 1
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

const CREW_HQ_DEPT = 'crew hq'

export function hqIsCrewHqDept(dept: { name: string | null }): boolean {
    return dept.name?.trim().toLowerCase() === CREW_HQ_DEPT
}

// Rerun's Chief of Staff where the workspace has one, even beside a Crew Member named Chief; else our
// Chief (by the install's description, then by name); else nobody.
export function hqChief(input: Pick<HqInput, 'members' | 'chiefOfStaff'>): HqChief | null {
    if (input.chiefOfStaff) return { id: HQ_CHIEF_OF_STAFF_ID, isChiefOfStaff: true, status: input.chiefOfStaff.status }
    const members = [...input.members].sort((a, b) => a.order - b.order)
    const chief = members.find((member) => member.id === chiefIdOf(members))
    return chief ? { id: chief.id, isChiefOfStaff: false, status: chief.status } : null
}

// The Dept. Chief belongs to; for the Chief of Staff (in no Dept.) or a Chief without one, the oldest
// Dept. named "Crew HQ". null with no Chief: a "Crew HQ" Dept. is then an ordinary room.
export function hqChiefDept(input: Pick<HqInput, 'members' | 'depts'>, chief: HqChief | null): string | null {
    if (!chief) return null
    const known = new Set(input.depts.map((dept) => dept.id))
    const own = chief.isChiefOfStaff ? null : input.members.find((member) => member.id === chief.id)?.deptId
    if (own && known.has(own)) return own
    return [...input.depts].filter(hqIsCrewHqDept).sort(hqDeptOrder)[0]?.id ?? null
}

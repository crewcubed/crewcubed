// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The input as one plane of floors, rooms and desks, top to bottom: the roof sign, Chief's Office (two
// storeys, Chief only), the Executive Suite (the rest of Chief's Dept.), the Dept. floors (four Depts.
// and a breakroom each, oldest lowest) and the lobby. Every floor is as wide as the widest; one
// elevator shaft runs the full height at the left. Building units, y growing downwards.

import { hqChief, hqChiefDept, hqDeptOrder, type HqChief, type HqDept, type HqInput, type HqMember } from './crew-cubed-hq-input.js'
import { hqRoomWidth, hqSetMap, type HqChiefsOfficeRoomKind, type HqRoomKind, type HqSetMap, type HqSpot } from './crew-cubed-hq-set.js'

export const HQ_DEPTS_PER_FLOOR = 4

const CHIEFS_OFFICE_ROOMS: readonly HqChiefsOfficeRoomKind[] = ['chiefs-desk', 'conference', 'golf', 'hoop', 'punching-bag', 'gym', 'tv', 'balcony']

export type HqDesk = { index: number; memberId: string | null; x: number; y: number }

// `spots` are in plane coordinates: x from the building's left, y the point on the floor they stand on.
// `beds`: in the living quarters, whose bed is where; a Crew Member switched off sleeps there.
export type HqRoom = { kind: HqRoomKind; deptId: string | null; x: number; width: number; desks: HqDesk[]; spots: HqSpot[]; beds?: HqDesk[] }

// `family`: the top floor of a home (the family's own, one `family` room).
export type HqFloorKind = 'family' | 'chiefs-office' | 'executive' | 'depts' | 'lobby'

// `top` and `floorLine` are plane y; the walkway runs along `floorLine`. The elevator stop's index
// counts floors from the lobby (0).
export type HqFloor = { kind: HqFloorKind; top: number; height: number; floorLine: number; rooms: HqRoom[]; elevatorStop: HqSpot }

// `undrawn`: Crew Members whose Dept. is not in the input; they are counted, listed under "No Dept."
// and reached through the list or the chat, not drawn.
export type HqPlane = {
    width: number
    height: number
    roofSign: string | null
    roofHeight: number
    elevator: { x: number; width: number }
    stairs?: { x: number; width: number }
    floors: HqFloor[]
    chief: HqChief | null
    chiefDeptId: string | null
    undrawn: string[]
}

export type HqListGroupKind = 'chiefs-office' | 'executive' | 'dept' | 'no-dept'

export type HqListGroup = { kind: HqListGroupKind; deptId: string | null; memberIds: string[] }

type Arrangement = {
    chief: HqChief | null
    chiefDeptId: string | null
    executive: HqMember[]
    otherDepts: { dept: HqDept; members: HqMember[] }[]
    undrawn: HqMember[]
}

function arrange(input: HqInput): Arrangement {
    const chief = hqChief(input)
    const chiefDeptId = hqChiefDept(input, chief)
    const depts = [...input.depts].sort(hqDeptOrder)
    const byDept = new Map<string, HqMember[]>(depts.map((dept) => [dept.id, []]))
    const undrawn: HqMember[] = []
    for (const member of [...input.members].sort((a, b) => a.order - b.order)) {
        if (chief && !chief.isChiefOfStaff && member.id === chief.id) continue
        const room = member.deptId === null ? undefined : byDept.get(member.deptId)
        if (room) room.push(member)
        else undrawn.push(member)
    }
    return {
        chief,
        chiefDeptId,
        executive: chiefDeptId ? (byDept.get(chiefDeptId) ?? []) : [],
        otherDepts: depts.filter((dept) => dept.id !== chiefDeptId).map((dept) => ({ dept, members: byDept.get(dept.id) ?? [] })),
        undrawn,
    }
}

export function hqNeedYou(input: Pick<HqInput, 'members'>): number {
    return input.members.filter((member) => member.status === 'waiting').length
}

// The desktop list: Chief's Office, the Executive Suite, every other Dept. in creation order (empty ones
// included), then "No Dept.". Members in creation order; no floor sub-groups.
export function hqListGroups(input: HqInput): HqListGroup[] {
    const { chief, chiefDeptId, executive, otherDepts, undrawn } = arrange(input)
    const ids = (members: HqMember[]) => members.map((member) => member.id)
    const groups: HqListGroup[] = []
    if (chief) groups.push({ kind: 'chiefs-office', deptId: chiefDeptId, memberIds: [chief.id] })
    if (executive.length > 0) groups.push({ kind: 'executive', deptId: chiefDeptId, memberIds: ids(executive) })
    for (const { dept, members } of otherDepts) groups.push({ kind: 'dept', deptId: dept.id, memberIds: ids(members) })
    if (undrawn.length > 0) groups.push({ kind: 'no-dept', deptId: null, memberIds: ids(undrawn) })
    return groups
}

type RoomPlan = { kind: HqRoomKind; deptId: string | null; occupants: (string | null)[] }

function deskRoom(kind: 'dept' | 'executive', deptId: string, members: HqMember[], map: HqSetMap): RoomPlan {
    const columns = Math.max(map.minDeskColumns, Math.ceil(members.length / 2))
    return { kind, deptId, occupants: Array.from({ length: columns * 2 }, (_, index) => members[index]?.id ?? null) }
}

function columnsOf(plan: RoomPlan): number {
    if (plan.kind === 'quarters' || plan.kind === 'family') return plan.occupants.length
    return plan.kind === 'dept' || plan.kind === 'executive' ? plan.occupants.length / 2 : 0
}

function placeRoom(plan: RoomPlan, x: number, floorLine: number, map: HqSetMap): HqRoom {
    const columns = columnsOf(plan)
    const spots = map.spots(plan.kind, columns).map((spot) => ({ ...spot, x: x + spot.x, y: floorLine - spot.y }))
    const desks = spots
        .filter((spot) => spot.kind === 'desk-seat' && spot.index < plan.occupants.length)
        .map((spot) => ({ index: spot.index, memberId: plan.occupants[spot.index] ?? null, x: spot.x, y: spot.y }))
    const room: HqRoom = { kind: plan.kind, deptId: plan.deptId, x, width: hqRoomWidth(map, plan.kind, columns), desks: plan.kind === 'quarters' ? [] : desks, spots }
    if (plan.kind === 'quarters') room.beds = spots.filter((spot) => spot.kind === 'bed').map((spot) => ({ index: spot.index, memberId: plan.occupants[spot.index] ?? null, x: spot.x, y: spot.y }))
    return room
}

export function hqFloors(input: HqInput, map: HqSetMap = hqSetMap(input.setId)): HqPlane {
    const { chief, chiefDeptId, executive, otherDepts, undrawn } = arrange(input)
    const breakroom: RoomPlan = { kind: 'breakroom', deptId: null, occupants: [] }
    const stack: { kind: HqFloorKind; storeys: number; height?: number; rooms: RoomPlan[] }[] = []
    const home = map.familyDoorGap !== undefined
    const family: RoomPlan = { kind: 'family', deptId: null, occupants: [] }
    if (home) stack.push({ kind: 'family', storeys: 1, height: map.familyFloorHeight, rooms: [family] })
    const ownOffice: RoomPlan[] = chief ? [{ kind: 'chiefs-desk', deptId: chiefDeptId, occupants: [chief.id] }] : []
    if (chief && !home) {
        const rooms = CHIEFS_OFFICE_ROOMS.map((kind): RoomPlan => (kind === 'chiefs-desk' ? ownOffice[0]! : { kind, deptId: null, occupants: [] }))
        stack.push({ kind: 'chiefs-office', storeys: 2, rooms })
    }
    const suite: RoomPlan[] = chiefDeptId && executive.length > 0 ? [deskRoom('executive', chiefDeptId, executive, map)] : []
    // In a home the lead's small office shares the floor under the family with the rest of its Dept.
    const underFamily = home ? [...ownOffice, ...suite] : suite
    if (underFamily.length > 0) stack.push({ kind: 'executive', storeys: 1, rooms: [...underFamily, breakroom] })
    const deptFloors: RoomPlan[][] = []
    for (let i = 0; i < otherDepts.length; i += HQ_DEPTS_PER_FLOOR) {
        deptFloors.push([...otherDepts.slice(i, i + HQ_DEPTS_PER_FLOOR).map(({ dept, members }) => deskRoom('dept', dept.id, members, map)), breakroom])
    }
    for (const rooms of deptFloors.reverse()) stack.push({ kind: 'depts', storeys: 1, rooms })
    const sleepers = map.bedWidth ? [...(chief && !chief.isChiefOfStaff ? [chief.id] : []), ...executive.map((member) => member.id), ...otherDepts.flatMap(({ members }) => members.map((member) => member.id))] : []
    const quarters: RoomPlan[] = sleepers.length > 0 ? [{ kind: 'quarters', deptId: null, occupants: sleepers }] : []
    stack.push({ kind: 'lobby', storeys: 1, rooms: [{ kind: 'lobby', deptId: null, occupants: [] }, ...quarters] })

    const roomsStart = map.elevatorWidth + (map.stairsWidth ?? 0)
    const contentWidth = (rooms: RoomPlan[]) => roomsStart + rooms.reduce((sum, plan) => sum + hqRoomWidth(map, plan.kind, columnsOf(plan)), 0)
    const width = Math.max(...stack.map((floor) => contentWidth(floor.rooms)))
    if (home) family.occupants = Array.from({ length: Math.max(1, Math.floor((width - roomsStart) / map.familyDoorGap!)) }, () => null)

    let top = map.roofHeight
    const floors: HqFloor[] = stack.map((floor, index) => {
        const height = floor.height ?? floor.storeys * map.storeyHeight
        const floorLine = top + height
        let x = roomsStart
        const rooms = floor.rooms.map((plan) => {
            const room = placeRoom(plan, x, floorLine, map)
            x += room.width
            return room
        })
        const placed: HqFloor = { kind: floor.kind, top, height, floorLine, rooms, elevatorStop: { kind: 'elevator-stop', index: stack.length - 1 - index, x: map.elevatorWidth / 2, y: floorLine } }
        top = floorLine
        return placed
    })

    return {
        width,
        height: top,
        roofSign: input.workspaceName?.trim() || null,
        roofHeight: map.roofHeight,
        elevator: { x: 0, width: map.elevatorWidth },
        ...(map.stairsWidth ? { stairs: { x: map.elevatorWidth, width: map.stairsWidth } } : {}),
        floors,
        chief,
        chiefDeptId,
        undrawn: undrawn.map((member) => member.id),
    }
}

// [CREW-CUBED] Home Base: each Crew Member's bed in the living quarters, by id. Empty in a set without beds.
export function hqBeds(plane: Pick<HqPlane, 'floors'>): Map<string, { x: number; y: number }> {
    const beds = new Map<string, { x: number; y: number }>()
    for (const floor of plane.floors) for (const room of floor.rooms) for (const bed of room.beds ?? []) if (bed.memberId) beds.set(bed.memberId, { x: bed.x, y: bed.y })
    return beds
}

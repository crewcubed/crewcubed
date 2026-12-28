// [CREW-CUBED] Home Base. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// Which set a workspace is drawn with, and which wall each Wing of the mansion shows
// (docs/crew-cubed/designs/home-base-mansion.md). Where Butler leads the set is `mansion`: a Wing the
// Home Crew or a Home template made shows its own wall, found by its name; a Wing the person made up
// shows one of three plain walls, by its order in the house.

import { leadOf } from './crew-cubed-chief.js'
import type { HqPlane, HqRoom } from './crew-cubed-hq-floors.js'
import type { HqDept, HqMember } from './crew-cubed-hq-input.js'

export type HqSetId = 'corporate' | 'mansion'

export const HQ_WING_WALLS = ['kitchen', 'money', 'calendar', 'shopping', 'entertainment', 'wellness', 'travel', 'upkeep', 'pets', 'study', 'career', 'safety', 'paperwork', 'family', 'occasions'] as const
export const HQ_PLAIN_WING_WALLS = ['parlour', 'workroom', 'conservatory'] as const

export type HqWingWall = (typeof HQ_WING_WALLS)[number] | (typeof HQ_PLAIN_WING_WALLS)[number]

export function hqSetIdFor(members: readonly Pick<HqMember, 'id' | 'name' | 'description'>[]): HqSetId {
    return leadOf(members)?.kind === 'butler' ? 'mansion' : 'corporate'
}

const NAMED: ReadonlySet<string> = new Set(HQ_WING_WALLS)

// Top floor first, left to right, as the Dept. walls of the corporate set are counted.
export function hqWingWalls(plane: Pick<HqPlane, 'floors'>, depts: readonly Pick<HqDept, 'id' | 'name'>[]): Map<HqRoom, HqWingWall> {
    const names = new Map(depts.map((dept) => [dept.id, dept.name?.trim().toLowerCase() ?? '']))
    const walls = new Map<HqRoom, HqWingWall>()
    let plain = 0
    for (const floor of plane.floors) {
        for (const room of floor.rooms) {
            if (room.kind !== 'dept') continue
            const name = names.get(room.deptId ?? '') ?? ''
            if (NAMED.has(name)) walls.set(room, name as HqWingWall)
            else walls.set(room, HQ_PLAIN_WING_WALLS[plain++ % HQ_PLAIN_WING_WALLS.length]!)
        }
    }
    return walls
}

// What the crew of a room works at in the mansion (Jason, 2026-12-28): each Wing has its own furniture,
// matching its wall (a cooking island in the Kitchen, a workbench in Upkeep); Butler has a writing desk,
// and the rest of his Wing the parlour's sideboard. A Wing called an office keeps the ordinary desks.
export const HQ_STATIONS = [...HQ_WING_WALLS, ...HQ_PLAIN_WING_WALLS, 'butler'] as const
export type HqStation = (typeof HQ_STATIONS)[number]

export function hqWingStations(plane: Pick<HqPlane, 'floors'>, depts: readonly Pick<HqDept, 'id' | 'name'>[]): Map<HqRoom, HqStation> {
    const walls = hqWingWalls(plane, depts)
    const office = new Set(depts.filter((dept) => /\boffice\b/i.test(dept.name ?? '')).map((dept) => dept.id))
    const stations = new Map<HqRoom, HqStation>()
    for (const floor of plane.floors) {
        for (const room of floor.rooms) {
            if (room.kind === 'chiefs-desk') stations.set(room, 'butler')
            else if (room.deptId && office.has(room.deptId)) continue
            else if (room.kind === 'executive') stations.set(room, 'parlour')
            else if (walls.has(room)) stations.set(room, walls.get(room)!)
        }
    }
    return stations
}

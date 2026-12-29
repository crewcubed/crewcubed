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

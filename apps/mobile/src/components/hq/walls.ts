// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Which Dept. wall each Dept. room shows, as the desktop's HQ/walls.ts: its order in the building (top
// floor first, left to right), mod the number of walls.

import type { HqPlane, HqRoom } from '@rerun/contracts'

export function deptWalls(plane: HqPlane, count: number): Map<HqRoom, number> {
    const walls = new Map<HqRoom, number>()
    let order = 0
    for (const floor of plane.floors)
        for (const room of floor.rooms) {
            if (room.kind !== 'dept') continue
            walls.set(room, order % count)
            order += 1
        }
    return walls
}

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Which of the Dept. walls each Dept. room shows: its order in the building (top floor first, left to
// right), mod the number of walls. A floor holds at most HQ_DEPTS_PER_FLOOR (4) Depts., fewer than the
// walls, so rooms side by side and rooms one floor apart never share a wall.

import type { HqPlane, HqRoom } from '@rerun/contracts'

export const DEPT_WALL_COUNT = 8

export function deptWalls(plane: HqPlane, count: number = DEPT_WALL_COUNT): Map<HqRoom, number> {
    const walls = new Map<HqRoom, number>()
    let order = 0
    for (const floor of plane.floors) {
        for (const room of floor.rooms) {
            if (room.kind !== 'dept') continue
            walls.set(room, order % count)
            order += 1
        }
    }
    return walls
}

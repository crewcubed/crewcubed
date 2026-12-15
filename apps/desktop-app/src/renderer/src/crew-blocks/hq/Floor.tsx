// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One floor of the plane: a labelled group with its heading, the elevator door, its rooms and the
// corridor that pads it to the building's width.

import type { HqFloor } from '@rerun/contracts'
import { DESK_ART } from './art'
import { Room, type RoomSign } from './Room'

export type RoomView = { sign: RoomSign | null; groupLabel: string | null; memberIds: readonly string[]; lit: boolean }

type Props = { floor: HqFloor; index: number; label: string; width: number; elevatorWidth: number; rooms: readonly RoomView[]; padding: number; onDept(deptId: string): void }

export function Floor({ floor, index, label, width, elevatorWidth, rooms, padding, onDept }: Props) {
    const headingId = `hq-floor-${index}`
    const last = floor.rooms[floor.rooms.length - 1]
    const end = last ? last.x + last.width : elevatorWidth
    return (
        <section className={`hq-floor hq-floor-${floor.kind}`} style={{ top: floor.top, width, height: floor.height }} aria-labelledby={headingId}>
            <h2 id={headingId} className="sr-only">
                {label}
            </h2>
            <img className="hq-elevator" src={DESK_ART.elevator} alt="" draggable={false} style={{ width: elevatorWidth }} />
            {floor.rooms.map((room, at) => (
                <Room key={`${room.kind}-${room.x}`} room={room} height={floor.height} padding={padding} onDept={onDept} {...rooms[at]} />
            ))}
            {end < width && <div className="hq-corridor" style={{ left: end, width: width - end }} />}
        </section>
    )
}

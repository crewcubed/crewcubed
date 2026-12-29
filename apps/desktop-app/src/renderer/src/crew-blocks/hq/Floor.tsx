// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One floor of the plane: a labelled group with its heading, the elevator door, its rooms and the
// corridor that pads it to the building's width.

import { hqStairsPaths, type HqFloor } from '@rerun/contracts'
import { DESK_ART } from './art'
import { Room, type RoomSign } from './Room'

export type RoomView = { sign: RoomSign | null; groupLabel: string | null; memberIds: readonly string[]; lit: boolean; art: string }

type Props = { floor: HqFloor; index: number; label: string; width: number; elevatorWidth: number; stairsWidth: number; rooms: readonly RoomView[]; padding: number; onDept(deptId: string): void }

// One flight, from the left of this floor up to the right of the floor above.
function Stairs({ left, width, height }: { left: number; width: number; height: number }) {
    const paths = hqStairsPaths(width, height)
    return (
        <svg className="hq-stairs" style={{ left, width, height }} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <path d={paths.fill} fill="#6b4226" />
            <path d={paths.edge} fill="none" stroke="#c9a15a" strokeWidth="2" />
            <path d={paths.rail} stroke="#3b2413" strokeWidth="3" strokeLinecap="round" />
        </svg>
    )
}

export function Floor({ floor, index, label, width, elevatorWidth, stairsWidth, rooms, padding, onDept }: Props) {
    const headingId = `hq-floor-${index}`
    const last = floor.rooms[floor.rooms.length - 1]
    const runsOn = floor.kind === 'chiefs-office' || floor.kind === 'lobby' || floor.kind === 'family'
    const end = last ? (runsOn ? width : last.x + last.width) : elevatorWidth + stairsWidth
    const family = floor.kind === 'family'
    return (
        <section className={`hq-floor hq-floor-${floor.kind}`} style={{ top: floor.top, width, height: floor.height }} aria-labelledby={headingId}>
            <h2 id={headingId} className="sr-only">
                {label}
            </h2>
            {family ? <div className="hq-room-family" style={{ position: 'absolute', left: 0, width: elevatorWidth + stairsWidth, height: floor.height }} /> : <img className="hq-elevator" src={floor.kind === 'chiefs-office' ? DESK_ART.elevatorChief : DESK_ART.elevator} alt="" draggable={false} style={{ width: elevatorWidth, height: floor.height }} />}
            {!family && stairsWidth > 0 && <Stairs left={elevatorWidth} width={stairsWidth} height={floor.height} />}
            {floor.rooms.map((room, at) => (
                <Room key={`${room.kind}-${room.x}`} room={room} height={floor.height} padding={padding} floorStart={floor.rooms[0].x} drawnWidth={runsOn && room === last ? width - room.x : room.width} onDept={onDept} {...rooms[at]} />
            ))}
            {end < width && <div className="hq-corridor" style={{ left: end, width: width - end }} />}
        </section>
    )
}

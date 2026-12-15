// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One room's background, door and sign. Its characters live in the overlay; the room is their labelled
// group (aria-owns), so a screen reader finds them under their Dept. in creation order.

import type { HqRoom } from '@rerun/contracts'
import { DESK_ART, DOOR_WIDTH, ROOM_ART } from './art'
import { characterDomId } from './Character'

export type RoomSign = { text: string; deptId: string | null }

type Props = {
    room: HqRoom
    height: number
    sign: RoomSign | null
    groupLabel: string | null
    memberIds: readonly string[]
    lit: boolean
    padding: number
    onDept(deptId: string): void
}

export function Room({ room, height, sign, groupLabel, memberIds, lit, padding, onDept }: Props) {
    const desks = room.kind === 'dept' || room.kind === 'executive'
    const background = desks ? { backgroundImage: `url("${ROOM_ART[room.kind]}")`, backgroundRepeat: 'repeat-x', backgroundPosition: `${padding}px 0` } : { backgroundImage: `url("${ROOM_ART[room.kind]}")` }
    return (
        <div
            className={`hq-room hq-room-${room.kind} ${lit ? 'is-lit' : ''}`}
            style={{ left: room.x, width: room.width, height, ...background }}
            role={groupLabel ? 'group' : undefined}
            aria-label={groupLabel ?? undefined}
            aria-owns={memberIds.length > 0 ? memberIds.map(characterDomId).join(' ') : undefined}
            data-dept={room.deptId ?? undefined}
        >
            {desks && <img className="hq-door" src={DESK_ART.door} alt="" draggable={false} style={{ left: room.width - DOOR_WIDTH }} />}
            {sign && (
                <h3 className="hq-sign">
                    {sign.deptId ? (
                        <button type="button" className="hq-sign-button" onClick={() => sign.deptId && onDept(sign.deptId)}>
                            {sign.text}
                        </button>
                    ) : (
                        <span className="hq-sign-button">{sign.text}</span>
                    )}
                </h3>
            )}
        </div>
    )
}

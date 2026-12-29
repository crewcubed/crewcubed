// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One room's background, door and sign. Its characters live in the overlay; the room is their labelled
// group (aria-owns), so a screen reader finds them under their Dept. in creation order.

import type { HqRoom } from '@rerun/contracts'
import { DESK_ART, DOOR_WIDTH, PENTHOUSE_WALL_KINDS, TERRACE_ART } from './art'
import { characterDomId } from './Character'

export type RoomSign = { text: string; deptId: string | null }

type Props = {
    room: HqRoom
    height: number
    sign: RoomSign | null
    groupLabel: string | null
    memberIds: readonly string[]
    lit: boolean
    art: string
    padding: number
    floorStart: number
    // The last room of Chief's Office and of the lobby runs on to the building's right edge.
    drawnWidth: number
    onDept(deptId: string): void
}

export function Room({ room, height, sign, groupLabel, memberIds, lit, art, padding, floorStart, drawnWidth, onDept }: Props) {
    const desks = room.kind === 'dept' || room.kind === 'executive'
    const background =
        room.kind === 'family' ? {}
        : room.kind === 'balcony'
            ? { backgroundImage: `url("${art}"), url("${TERRACE_ART}")`, backgroundRepeat: 'no-repeat, repeat-x', backgroundPosition: '0 0, 0 0', backgroundSize: 'auto 100%, auto 100%' }
            : { backgroundImage: `url("${art}")`, backgroundRepeat: 'repeat-x', backgroundPosition: `${desks ? padding : PENTHOUSE_WALL_KINDS.has(room.kind) ? floorStart - room.x : 0}px 0`, backgroundSize: 'auto 100%' }
    return (
        <div
            className={`hq-room hq-room-${room.kind} ${lit ? 'is-lit' : ''}`}
            style={{ left: room.x, width: drawnWidth, height, ...background }}
            role={groupLabel ? 'group' : undefined}
            aria-label={groupLabel ?? undefined}
            aria-owns={memberIds.length > 0 ? memberIds.map(characterDomId).join(' ') : undefined}
            data-dept={room.deptId ?? undefined}
        >
            {room.kind === 'balcony' && <div className="hq-railing" aria-hidden="true" />}
            {room.kind === 'lobby' && (
                <span className="hq-lobby-sign" style={{ left: (room.spots.find((spot) => spot.kind === 'mail-desk')?.x ?? room.x) - room.x }} aria-hidden="true">
                    Crew Cubed
                </span>
            )}
            {desks && <img className="hq-door" src={DESK_ART.door} alt="" draggable={false} style={{ left: drawnWidth - DOOR_WIDTH }} />}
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

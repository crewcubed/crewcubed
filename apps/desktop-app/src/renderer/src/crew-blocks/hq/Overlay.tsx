// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The one layer that holds every character and every desk in building units, so a walk (step 3) never
// changes a character's parent. Characters sit behind their desks: back row, back desks, front row,
// front desks, all in one stacking context. Desks show the status layers (lamp on, screen lit).

import type { ReactNode } from 'react'
import { hqFixtureKey, hqPoseFor, type HqPlane, type HqStatus } from '@rerun/contracts'
import type { HqFace } from './adapt'
import { CHIEF_CHAIR_HEIGHT, CHIEF_CHAIR_WIDTH, CHIEF_DESK_HEIGHT, CHIEF_DESK_WIDTH, DESK_ART, DESK_HEIGHT, DESK_WIDTH, ROOM_FURNITURE } from './art'
import { Character } from './Character'

export type Seated = { id: string; label: string; face: HqFace; status: HqStatus; starred: boolean }

type Props = { plane: HqPlane; seated: ReadonlyMap<string, Seated>; onPick(id: string): void; children?: ReactNode }

export function Overlay({ plane, seated, onPick, children }: Props) {
    return (
        <div className="hq-overlay" style={{ width: plane.width, height: plane.height }}>
            {plane.floors.flatMap((floor, index) =>
                floor.rooms.flatMap((room) =>
                    (ROOM_FURNITURE[room.kind] ?? []).flatMap((item) => {
                        const spot = room.spots.find((each) => each.kind === item.spot)
                        if (!spot) return []
                        const at = { left: spot.x + item.dx - item.width / 2, top: floor.floorLine - item.height - (item.rise ?? 0), width: item.width, height: item.height, zIndex: item.front ? 7 : 2 }
                        return [<img key={`${room.x}-${item.src}`} className={`hq-furniture ${item.hangs ? 'is-hanging' : ''}`} src={item.src} alt="" draggable={false} style={at} data-fixture={item.hangs ? hqFixtureKey(index, item.spot) : undefined} aria-hidden="true" />]
                    }),
                ),
            )}
            {plane.floors.flatMap((floor) =>
                floor.rooms.flatMap((room) =>
                    room.desks.map((desk) => {
                        if (room.kind === 'chiefs-desk') {
                            const at = { left: desk.x - CHIEF_DESK_WIDTH / 2, top: desk.y - CHIEF_DESK_HEIGHT + 2, zIndex: 4 }
                            const chair = { left: desk.x - CHIEF_CHAIR_WIDTH / 2, top: desk.y - CHIEF_CHAIR_HEIGHT - 4, width: CHIEF_CHAIR_WIDTH, height: CHIEF_CHAIR_HEIGHT, zIndex: 2 }
                            return [
                                <img key={`${room.x}-${desk.index}-chair`} className="hq-furniture" src={DESK_ART.chiefChair} alt="" draggable={false} style={chair} aria-hidden="true" />,
                                <img key={`${room.x}-${desk.index}-${desk.y}`} className="hq-chief-desk" src={DESK_ART.chiefDesk} alt="" draggable={false} style={at} aria-hidden="true" />,
                            ]
                        }
                        const back = desk.y !== floor.floorLine
                        const who = desk.memberId ? seated.get(desk.memberId) : undefined
                        const look = who ? hqPoseFor(who.status) : null
                        const at = { left: desk.x - DESK_WIDTH / 2, top: desk.y - DESK_HEIGHT + 2, zIndex: back ? 2 : 4 }
                        return (
                            <div key={`${room.x}-${desk.index}-${desk.y}`} className={`hq-desk-spot ${back ? 'is-back' : ''}`} style={at} aria-hidden="true">
                                <img className="hq-desk hq-desk-base" src={DESK_ART.desk} alt="" draggable={false} />
                                {look?.lampOn && <img className="hq-desk" src={DESK_ART.lampOn} alt="" draggable={false} />}
                                {look?.screenLit && <img className="hq-desk" src={DESK_ART.screenLit} alt="" draggable={false} />}
                            </div>
                        )
                    }),
                ),
            )}
            {plane.floors.flatMap((floor) =>
                floor.rooms.flatMap((room) =>
                    room.desks.map((desk) => {
                        const who = desk.memberId ? seated.get(desk.memberId) : undefined
                        return who ? <Character key={who.id} id={who.id} label={who.label} starred={who.starred} face={who.face} status={who.status} x={desk.x} y={desk.y} back={desk.y !== floor.floorLine} onPick={onPick} /> : null
                    }),
                ),
            )}
            {children}
        </div>
    )
}

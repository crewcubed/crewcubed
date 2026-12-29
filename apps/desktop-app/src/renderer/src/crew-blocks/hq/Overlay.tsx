// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The one layer that holds every character and every desk in building units, so a walk (step 3) never
// changes a character's parent. Characters sit behind their desks: back row, back desks, front row,
// front desks, all in one stacking context. Desks show the status layers (lamp on, screen lit).

import type { ReactNode } from 'react'
import { hqBeds, hqFixtureKey, hqPoseFor, type HqPlane, type HqRoom, type HqStatus } from '@rerun/contracts'
import type { HqFace } from './adapt'
import { BED_ART, BED_HEIGHT, BED_WIDTH, CHIEF_CHAIR_HEIGHT, CHIEF_CHAIR_WIDTH, CHIEF_DESK_HEIGHT, CHIEF_DESK_WIDTH, DESK_ART, DESK_HEIGHT, DESK_WIDTH, MANSION_ROOM_FURNITURE, ROOM_FURNITURE } from './art'
import { Character } from './Character'

export type Seated = { id: string; label: string; face: HqFace; status: HqStatus }

type Props = { plane: HqPlane; seated: ReadonlyMap<string, Seated>; stations: ReadonlyMap<HqRoom, string> | null; onPick(id: string): void; children?: ReactNode }

export function Overlay({ plane, seated, stations, onPick, children }: Props) {
    const beds = hqBeds(plane)
    // [CREW-CUBED] Home Base: under the family's floor the lead has an ordinary desk in a small office, and
    // the plane ends at the family's floor, so whoever walks it shows only its legs.
    const home = plane.floors.some((floor) => floor.kind === 'family')
    return (
        <div className={`hq-overlay ${home ? 'is-home' : ''}`} style={{ width: plane.width, height: plane.height }}>
            {plane.floors.flatMap((floor, index) =>
                floor.rooms.flatMap((room) =>
                    ((home && MANSION_ROOM_FURNITURE[room.kind]) || ROOM_FURNITURE[room.kind] || []).flatMap((item) => {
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
                        const station = stations?.get(room)
                        if (room.kind === 'chiefs-desk' && !home) {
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
                                {station ? (
                                    <>
                                        <img className="hq-station" src={station} alt="" draggable={false} />
                                        {look?.lampOn && <span className="hq-station-glow" />}
                                    </>
                                ) : (
                                    <>
                                        <img className="hq-desk hq-desk-base" src={DESK_ART.desk} alt="" draggable={false} />
                                        {look?.lampOn && <img className="hq-desk" src={DESK_ART.lampOn} alt="" draggable={false} />}
                                        {look?.screenLit && <img className="hq-desk" src={DESK_ART.screenLit} alt="" draggable={false} />}
                                    </>
                                )}
                            </div>
                        )
                    }),
                ),
            )}
            {plane.floors.flatMap((floor) =>
                floor.rooms.flatMap((room) =>
                    room.desks.map((desk) => {
                        const who = desk.memberId ? seated.get(desk.memberId) : undefined
                        if (!who) return null
                        // [CREW-CUBED] Home Base: a Crew Member switched off sleeps in its bed downstairs.
                        const bed = who.status === 'offline' ? beds.get(who.id) : undefined
                        return <Character key={who.id} id={who.id} label={who.label} face={who.face} status={who.status} x={bed?.x ?? desk.x} y={bed?.y ?? desk.y} back={!bed && desk.y !== floor.floorLine} onPick={onPick} />
                    }),
                ),
            )}
            {plane.floors.flatMap((floor) =>
                floor.rooms.flatMap((room) =>
                    (room.beds ?? []).map((bed) => <img key={`bed-${bed.index}`} className="hq-furniture" src={BED_ART} alt="" draggable={false} style={{ left: bed.x - BED_WIDTH / 2, top: bed.y - BED_HEIGHT, width: BED_WIDTH, height: BED_HEIGHT, zIndex: 4 }} aria-hidden="true" />),
                ),
            )}
            {children}
        </div>
    )
}

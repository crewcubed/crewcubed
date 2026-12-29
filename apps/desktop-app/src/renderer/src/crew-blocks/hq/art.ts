// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The corporate set's art as URLs, by room kind and by status layer.

import { HQ_PLAIN_WING_WALLS, HQ_STATIONS, HQ_WING_WALLS, type HqStation, type HqActivity, type HqCoreSpot, type HqRoomKind, type HqWingWall } from '@rerun/contracts'
import bed from './art/mansion/bed.webp'
import butlersOffice from './art/mansion/butler-office.webp'
import landing from './art/mansion/landing.webp'
import living from './art/mansion/living.webp'
import popcorn from './art/mansion/popcorn.webp'
import sofa from './art/mansion/sofa.webp'
import mansionQuarters from './art/mansion/quarters.webp'
import teaIcebox from './art/mansion/tea-icebox.webp'
import teaSettee from './art/mansion/tea-settee.webp'
import teaTable from './art/mansion/tea-table.webp'
import teaUrn from './art/mansion/tea-urn.webp'
import tearoom from './art/mansion/tearoom.webp'
import wardrobe from './art/mansion/wardrobe.webp'
import bagStand from './art/corporate/bag-stand.webp'
import bag from './art/corporate/bag.webp'
import balcony from './art/corporate/balcony.webp'
import breakEspresso from './art/corporate/break-espresso.webp'
import breakFridge from './art/corporate/break-fridge.webp'
import breakSnacks from './art/corporate/break-snacks.webp'
import breakSofa from './art/corporate/break-sofa.webp'
import breakroom from './art/corporate/breakroom.webp'
import car from './art/corporate/car.webp'
import chiefChair from './art/corporate/chief-chair.webp'
import chiefDesk from './art/corporate/chief-desk.webp'
import conferenceChairs from './art/corporate/conference-chairs.webp'
import conferenceTable from './art/corporate/conference-table.webp'
import dept0 from './art/corporate/dept-0.webp'
import dept1 from './art/corporate/dept-1.webp'
import dept2 from './art/corporate/dept-2.webp'
import dept3 from './art/corporate/dept-3.webp'
import dept4 from './art/corporate/dept-4.webp'
import dept5 from './art/corporate/dept-5.webp'
import dept6 from './art/corporate/dept-6.webp'
import dept7 from './art/corporate/dept-7.webp'
import desk from './art/corporate/desk.webp'
import door from './art/corporate/door.svg'
import elevatorChief from './art/corporate/elevator-chief.webp'
import elevator from './art/corporate/elevator.webp'
import executive from './art/corporate/executive.webp'
import hoopStand from './art/corporate/hoop-stand.webp'
import lampOn from './art/corporate/lamp-on.svg'
import lobbyCart from './art/corporate/lobby-cart.webp'
import lobbyDesk from './art/corporate/lobby-desk.webp'
import lobbyDoor from './art/corporate/lobby-door.webp'
import lobby from './art/corporate/lobby.webp'
import loungeChairs from './art/corporate/lounge-chairs.webp'
import penthouse from './art/corporate/penthouse.webp'
import puttingGreen from './art/corporate/putting-green.webp'
import screenLit from './art/corporate/screen-lit.svg'
import terrace from './art/corporate/terrace.webp'
import tvCouch from './art/corporate/tv-couch.webp'
import weightSet from './art/corporate/weight-set.webp'

// Creative studio, finance, tech lab, green, library, sales, marketing, research; deptWalls() picks one
// per Dept. room. As many as DEPT_WALL_COUNT.
export const DEPT_WALLS: readonly string[] = [dept0, dept1, dept2, dept3, dept4, dept5, dept6, dept7]

// [CREW-CUBED] Home Base: the mansion's Wing walls (art/mansion/wing-<name>.webp), one for each Wing the
// Home Crew and the Home templates make and three plain ones; hqWingWalls() picks one per Wing.
const WING_FILES = import.meta.glob<string>('./art/mansion/wing-*.webp', { eager: true, query: '?url', import: 'default' })
export const WING_WALLS = Object.fromEntries([...HQ_WING_WALLS, ...HQ_PLAIN_WING_WALLS].map((wall) => [wall, WING_FILES[`./art/mansion/wing-${wall}.webp`]])) as Record<HqWingWall, string>

// What each room of the mansion works at, in the 68 x 44 px slot of a desk (art/mansion/station-<name>.webp).
const STATION_FILES = import.meta.glob<string>('./art/mansion/station-*.webp', { eager: true, query: '?url', import: 'default' })
export const STATION_ART = Object.fromEntries(HQ_STATIONS.map((station) => [station, STATION_FILES[`./art/mansion/station-${station}.webp`]])) as Record<HqStation, string>

// The mansion's own rooms: the crew's living room where the corporate set has its lobby, the living quarters,
// the family's landing of closed doors,
// Butler's small office and the rest of his Wing beside it.
export const MANSION_ROOM_ART: Partial<Record<HqRoomKind, string>> = { lobby: living, family: landing, quarters: mansionQuarters, breakroom: tearoom, 'chiefs-desk': butlersOffice, executive: WING_WALLS.parlour }


export const ROOM_ART: Record<HqRoomKind, string> = {
    dept: dept0,
    executive,
    breakroom,
    quarters: mansionQuarters,
    family: landing,
    lobby,
    'chiefs-desk': penthouse,
    conference: penthouse,
    golf: penthouse,
    hoop: penthouse,
    'punching-bag': penthouse,
    gym: penthouse,
    tv: penthouse,
    balcony,
}

// Chief's Office rooms that show one back wall running on across the floor, room after room.
export const PENTHOUSE_WALL_KINDS: ReadonlySet<HqRoomKind> = new Set(['chiefs-desk', 'conference', 'golf', 'hoop', 'punching-bag', 'gym', 'tv'])

// What a scene uses in a room, standing on the floor line at its spot (dx from the spot to the sprite's
// centre), `rise` px above the floor line. `front` draws it over the characters, as the desks are: the
// conference table hides a seated attendee up to the waist, the chairs stay behind them. `hangs`: a piece a
// scene swings from its top (the punching bag), found by hqFixtureKey.
export type HqFurniture = { src: string; spot: HqActivity | HqCoreSpot; dx: number; width: number; height: number; rise?: number; front: boolean; hangs?: boolean }

// The open terrace past the balcony's own picture, out to the building's edge.
export const TERRACE_ART = terrace

export const ROOM_FURNITURE: Partial<Record<HqRoomKind, readonly HqFurniture[]>> = {
    quarters: [{ src: wardrobe, spot: 'bed', dx: -46, width: 22, height: 44, front: false }],
    breakroom: [
        { src: breakEspresso, spot: 'coffee-machine', dx: 0, width: 28, height: 34, front: false },
        { src: breakFridge, spot: 'water-cooler', dx: 0, width: 14, height: 48, front: false },
        { src: breakSnacks, spot: 'snack-table', dx: 0, width: 30, height: 30, front: false },
        { src: breakSofa, spot: 'couch', dx: 2, width: 39, height: 26, front: false },
    ],
    lobby: [
        { src: lobbyDoor, spot: 'lobby-door', dx: 0, width: 56, height: 78, front: false },
        { src: lobbyDesk, spot: 'mail-desk', dx: 0, width: 75, height: 32, front: false },
        { src: lobbyCart, spot: 'coffee-machine', dx: 0, width: 27, height: 32, front: false },
    ],
    golf: [{ src: puttingGreen, spot: 'putting-green', dx: 14, width: 150, height: 30, front: false }],
    conference: [
        { src: conferenceChairs, spot: 'conference-chair', dx: 60, width: 172, height: 16, rise: 18, front: false },
        { src: conferenceTable, spot: 'conference-chair', dx: 60, width: 172, height: 20, front: true },
    ],
    hoop: [{ src: hoopStand, spot: 'hoop', dx: 0, width: 65, height: 150, front: false }],
    'punching-bag': [
        { src: bagStand, spot: 'punching-bag', dx: -10, width: 67, height: 119, front: false },
        { src: bag, spot: 'punching-bag', dx: 0, width: 32, height: 91, rise: 19, front: false, hangs: true },
    ],
    gym: [{ src: weightSet, spot: 'weight-bench', dx: 0, width: 120, height: 44, front: false }],
    tv: [{ src: tvCouch, spot: 'tv-couch', dx: 0, width: 150, height: 87, front: false }],
    balcony: [{ src: loungeChairs, spot: 'balcony-rail', dx: -62, width: 110, height: 29, front: false }],
}

// The mansion's breakroom is the crew's tea room and its lobby their living room: the same spots, their own
// pieces.
export const MANSION_ROOM_FURNITURE: Partial<Record<HqRoomKind, readonly HqFurniture[]>> = {
    lobby: [
        { src: popcorn, spot: 'lobby-door', dx: 22, width: 27, height: 44, front: false },
        { src: sofa, spot: 'mail-desk', dx: -20, width: 85, height: 40, front: false },
    ],
    breakroom: [
        { src: teaUrn, spot: 'coffee-machine', dx: 0, width: 25, height: 40, front: false },
        { src: teaIcebox, spot: 'water-cooler', dx: 0, width: 15.5, height: 48, front: false },
        { src: teaTable, spot: 'snack-table', dx: 0, width: 25, height: 34, front: false },
        { src: teaSettee, spot: 'couch', dx: 2, width: 42.5, height: 28, front: false },
    ],
}

export const DESK_ART = { desk, chiefDesk, chiefChair, lampOn, screenLit, door, elevator, elevatorChief, car }

export const BED_ART = bed
export const BED_WIDTH = 62
export const BED_HEIGHT = 27
export const DESK_WIDTH = 58
export const DESK_HEIGHT = 40
export const DOOR_WIDTH = 24
export const CHIEF_DESK_WIDTH = 176
export const CHIEF_DESK_HEIGHT = 46
export const CHIEF_CHAIR_WIDTH = 47
export const CHIEF_CHAIR_HEIGHT = 62

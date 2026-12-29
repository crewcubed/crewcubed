// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The corporate set's art on the phone (docs/crew-cubed/crew-hq.md, "The set"): the desktop's WebP
// pictures, copied by scripts/crew-hq-art.mjs as `@2x` files so React Native sizes them in points. The
// small SVG pieces (sky, city, door, lamp, screen) are drawn in Decor.tsx.

import type { HqActivity, HqCoreSpot, HqRoomKind, HqStation, HqWingWall } from '@rerun/contracts'

type Picture = { source: number; width: number; height: number }

const art = (source: number, width: number, height: number): Picture => ({ source, width, height })

const dept = [
    art(require('./art/corporate/dept-0.webp'), 280, 120),
    art(require('./art/corporate/dept-1.webp'), 280, 120),
    art(require('./art/corporate/dept-2.webp'), 280, 120),
    art(require('./art/corporate/dept-3.webp'), 280, 120),
    art(require('./art/corporate/dept-4.webp'), 280, 120),
    art(require('./art/corporate/dept-5.webp'), 280, 120),
    art(require('./art/corporate/dept-6.webp'), 280, 120),
    art(require('./art/corporate/dept-7.webp'), 280, 120),
]
const penthouse = art(require('./art/corporate/penthouse.webp'), 560, 240)

// Creative studio, finance, tech lab, green, library, sales, marketing, research; deptWalls() picks one
// per Dept. room.
export const DEPT_WALLS: readonly Picture[] = dept

// [CREW-CUBED] Home Base: the mansion's Wing walls, copied from the desktop's art/mansion; hqWingWalls()
// picks one per Wing.
export const WING_WALLS: Record<HqWingWall, Picture> = {
    kitchen: art(require('./art/mansion/wing-kitchen.webp'), 280, 120),
    money: art(require('./art/mansion/wing-money.webp'), 280, 120),
    calendar: art(require('./art/mansion/wing-calendar.webp'), 280, 120),
    shopping: art(require('./art/mansion/wing-shopping.webp'), 280, 120),
    entertainment: art(require('./art/mansion/wing-entertainment.webp'), 280, 120),
    wellness: art(require('./art/mansion/wing-wellness.webp'), 280, 120),
    travel: art(require('./art/mansion/wing-travel.webp'), 280, 120),
    upkeep: art(require('./art/mansion/wing-upkeep.webp'), 280, 120),
    pets: art(require('./art/mansion/wing-pets.webp'), 280, 120),
    study: art(require('./art/mansion/wing-study.webp'), 280, 120),
    career: art(require('./art/mansion/wing-career.webp'), 280, 120),
    safety: art(require('./art/mansion/wing-safety.webp'), 280, 120),
    paperwork: art(require('./art/mansion/wing-paperwork.webp'), 280, 120),
    family: art(require('./art/mansion/wing-family.webp'), 280, 120),
    occasions: art(require('./art/mansion/wing-occasions.webp'), 280, 120),
    parlour: art(require('./art/mansion/wing-parlour.webp'), 280, 120),
    workroom: art(require('./art/mansion/wing-workroom.webp'), 280, 120),
    conservatory: art(require('./art/mansion/wing-conservatory.webp'), 280, 120),
}

// What each room of the mansion works at, in the 68 x 44 px slot of a desk.
export const STATION_ART: Record<HqStation, number> = {
    kitchen: require('./art/mansion/station-kitchen.webp'),
    money: require('./art/mansion/station-money.webp'),
    calendar: require('./art/mansion/station-calendar.webp'),
    shopping: require('./art/mansion/station-shopping.webp'),
    entertainment: require('./art/mansion/station-entertainment.webp'),
    wellness: require('./art/mansion/station-wellness.webp'),
    travel: require('./art/mansion/station-travel.webp'),
    upkeep: require('./art/mansion/station-upkeep.webp'),
    pets: require('./art/mansion/station-pets.webp'),
    study: require('./art/mansion/station-study.webp'),
    career: require('./art/mansion/station-career.webp'),
    safety: require('./art/mansion/station-safety.webp'),
    paperwork: require('./art/mansion/station-paperwork.webp'),
    family: require('./art/mansion/station-family.webp'),
    occasions: require('./art/mansion/station-occasions.webp'),
    parlour: require('./art/mansion/station-parlour.webp'),
    workroom: require('./art/mansion/station-workroom.webp'),
    conservatory: require('./art/mansion/station-conservatory.webp'),
    butler: require('./art/mansion/station-butler.webp'),
}
export const STATION_WIDTH = 68
export const STATION_HEIGHT = 44

const mansionQuarters = art(require('./art/mansion/quarters.webp'), 280, 120)
// The mansion's own rooms: the crew's living room where the corporate set has its lobby, the living quarters,
// the family's landing of closed doors,
// Butler's small office and the rest of his Wing beside it.
export const MANSION_ROOM_ART: Partial<Record<HqRoomKind, Picture>> = { lobby: art(require('./art/mansion/living.webp'), 337, 120), family: art(require('./art/mansion/landing.webp'), 281, 120), quarters: mansionQuarters, breakroom: art(require('./art/mansion/tearoom.webp'), 280, 120), 'chiefs-desk': art(require('./art/mansion/butler-office.webp'), 280, 120), executive: WING_WALLS.parlour }


export const STAIRWELL_ART = art(require('./art/mansion/corridor.webp'), 280, 120)

export const ROOM_ART: Record<HqRoomKind, Picture> = {
    dept: dept[0],
    executive: art(require('./art/corporate/executive.webp'), 280, 120),
    breakroom: art(require('./art/corporate/breakroom.webp'), 280, 120),
    quarters: mansionQuarters,
    lobby: art(require('./art/corporate/lobby.webp'), 280, 120),
    family: mansionQuarters,
    'chiefs-desk': penthouse,
    conference: penthouse,
    golf: penthouse,
    hoop: penthouse,
    'punching-bag': penthouse,
    gym: penthouse,
    tv: penthouse,
    balcony: art(require('./art/corporate/balcony.webp'), 208, 240),
}

export const PENTHOUSE_WALL_KINDS: ReadonlySet<HqRoomKind> = new Set(['chiefs-desk', 'conference', 'golf', 'hoop', 'punching-bag', 'gym', 'tv'])

export const TERRACE_ART = art(require('./art/corporate/terrace.webp'), 315.5, 240)
export const MANSION_HALLWAY_ART = art(require('./art/mansion/corridor.webp'), 280, 120)

// The mansion's breakroom is the crew's tea room and its lobby their living room: the same spots, their own
// pieces.
export const MANSION_ROOM_FURNITURE: Partial<Record<HqRoomKind, readonly HqFurniture[]>> = {
    lobby: [
        { source: require('./art/mansion/popcorn.webp'), spot: 'lobby-door', dx: 22, width: 27, height: 44, front: false },
        { source: require('./art/mansion/sofa.webp'), spot: 'mail-desk', dx: -20, width: 85, height: 40, front: false },
    ],
    breakroom: [
        { source: require('./art/mansion/tea-urn.webp'), spot: 'coffee-machine', dx: 0, width: 25, height: 40, front: false },
        { source: require('./art/mansion/tea-icebox.webp'), spot: 'water-cooler', dx: 0, width: 15.5, height: 48, front: false },
        { source: require('./art/mansion/tea-table.webp'), spot: 'snack-table', dx: 0, width: 25, height: 34, front: false },
        { source: require('./art/mansion/tea-settee.webp'), spot: 'couch', dx: 2, width: 42.5, height: 28, front: false },
    ],
}

export const HALLWAY_ART = art(require('./art/corporate/hallway.webp'), 272.5, 120)

// As the desktop's ROOM_FURNITURE (HQ/art.ts): what a scene uses in a room, on the floor line at its
// spot, `rise` above it; `front` draws it over the characters; `hangs` swings from its top.
export type HqFurniture = { source: number; spot: HqActivity | HqCoreSpot; dx: number; width: number; height: number; rise?: number; front: boolean; hangs?: boolean }

export const ROOM_FURNITURE: Partial<Record<HqRoomKind, readonly HqFurniture[]>> = {
    quarters: [{ source: require('./art/mansion/wardrobe.webp'), spot: 'bed', dx: -46, width: 22, height: 44, front: false }],
    breakroom: [
        { source: require('./art/corporate/break-espresso.webp'), spot: 'coffee-machine', dx: 0, width: 28, height: 34, front: false },
        { source: require('./art/corporate/break-fridge.webp'), spot: 'water-cooler', dx: 0, width: 14, height: 48, front: false },
        { source: require('./art/corporate/break-snacks.webp'), spot: 'snack-table', dx: 0, width: 30, height: 30, front: false },
        { source: require('./art/corporate/break-sofa.webp'), spot: 'couch', dx: 2, width: 39, height: 26, front: false },
    ],
    lobby: [
        { source: require('./art/corporate/lobby-door.webp'), spot: 'lobby-door', dx: 0, width: 56, height: 78, front: false },
        { source: require('./art/corporate/lobby-desk.webp'), spot: 'mail-desk', dx: 0, width: 75, height: 32, front: false },
        { source: require('./art/corporate/lobby-cart.webp'), spot: 'coffee-machine', dx: 0, width: 27, height: 32, front: false },
    ],
    golf: [{ source: require('./art/corporate/putting-green.webp'), spot: 'putting-green', dx: 14, width: 150, height: 30, front: false }],
    conference: [
        { source: require('./art/corporate/conference-chairs.webp'), spot: 'conference-chair', dx: 60, width: 172, height: 16, rise: 18, front: false },
        { source: require('./art/corporate/conference-table.webp'), spot: 'conference-chair', dx: 60, width: 172, height: 20, front: true },
    ],
    hoop: [{ source: require('./art/corporate/hoop-stand.webp'), spot: 'hoop', dx: 0, width: 65, height: 150, front: false }],
    'punching-bag': [
        { source: require('./art/corporate/bag-stand.webp'), spot: 'punching-bag', dx: -10, width: 67, height: 119, front: false },
        { source: require('./art/corporate/bag.webp'), spot: 'punching-bag', dx: 0, width: 32, height: 91, rise: 19, front: false, hangs: true },
    ],
    gym: [{ source: require('./art/corporate/weight-set.webp'), spot: 'weight-bench', dx: 0, width: 120, height: 44, front: false }],
    tv: [{ source: require('./art/corporate/tv-couch.webp'), spot: 'tv-couch', dx: 0, width: 150, height: 87, front: false }],
    balcony: [{ source: require('./art/corporate/lounge-chairs.webp'), spot: 'balcony-rail', dx: -62, width: 110, height: 29, front: false }],
}

export const DESK_ART = {
    desk: require('./art/corporate/desk.webp') as number,
    chiefDesk: require('./art/corporate/chief-desk.webp') as number,
    chiefChair: require('./art/corporate/chief-chair.webp') as number,
    elevator: require('./art/corporate/elevator.webp') as number,
    elevatorChief: require('./art/corporate/elevator-chief.webp') as number,
    car: require('./art/corporate/car.webp') as number,
}

export const BED_ART = require('./art/mansion/bed.webp') as number
export const BED_WIDTH = 62
export const BED_HEIGHT = 27
export const DESK_WIDTH = 58
export const DESK_HEIGHT = 40
export const DOOR_WIDTH = 24
export const CHIEF_DESK_WIDTH = 176
export const CHIEF_DESK_HEIGHT = 46
export const CHIEF_CHAIR_WIDTH = 47
export const CHIEF_CHAIR_HEIGHT = 62
export const CAR_WIDTH = 40
export const CAR_HEIGHT = 72

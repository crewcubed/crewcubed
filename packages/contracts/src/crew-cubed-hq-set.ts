// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The map half of a set: room sizes and named spots, in building units (1 unit = 1 CSS pixel at 100%).
// The art half lives with each app; behaviour reads only this. A spot's x is from its room's left
// edge, its y the height above the floor line.

export type HqDeskRoomKind = 'dept' | 'executive'
export type HqChiefsOfficeRoomKind = 'chiefs-desk' | 'conference' | 'golf' | 'hoop' | 'punching-bag' | 'gym' | 'tv' | 'balcony'
// `quarters`: where the crew of a home sleeps, on the bottom floor of a set that has beds.
export type HqFixedRoomKind = 'breakroom' | 'lobby' | 'quarters' | HqChiefsOfficeRoomKind
export type HqRoomKind = HqDeskRoomKind | HqFixedRoomKind

export const HQ_CORE_SPOTS = ['desk-seat', 'desk-visitor', 'room-door', 'elevator-stop', 'lobby-door', 'mail-desk', 'bed'] as const
export const HQ_ACTIVITIES = ['coffee-machine', 'water-cooler', 'snack-table', 'couch', 'conference-chair', 'putting-green', 'hoop', 'punching-bag', 'weight-bench', 'tv-couch', 'balcony-rail'] as const

export type HqCoreSpot = (typeof HQ_CORE_SPOTS)[number]
export type HqActivity = (typeof HQ_ACTIVITIES)[number]

// `index` tells spots of one kind apart (desk n, conference chair n); `row` 0 is the front row of desks.
export type HqSpot = { kind: HqCoreSpot | HqActivity; index: number; x: number; y: number; row?: 0 | 1 }

export type HqSetMap = {
    storeyHeight: number
    roofHeight: number
    elevatorWidth: number
    deskColumnWidth: number
    roomPadding: number
    minDeskColumns: number
    fixedRoomWidths: Record<HqFixedRoomKind, number>
    activities: readonly HqActivity[]
    // The width of one bed's place in the living quarters; a set without it has no living quarters.
    bedWidth?: number
    spots(kind: HqRoomKind, deskColumns: number): HqSpot[]
}

export function hqRoomWidth(map: HqSetMap, kind: HqRoomKind, deskColumns: number): number {
    if (kind === 'dept' || kind === 'executive') return 2 * map.roomPadding + deskColumns * map.deskColumnWidth
    if (kind === 'quarters') return 2 * map.roomPadding + deskColumns * (map.bedWidth ?? 0)
    return map.fixedRoomWidths[kind]
}

const CORPORATE = {
    storeyHeight: 120,
    roofHeight: 56,
    elevatorWidth: 56,
    deskColumnWidth: 72,
    roomPadding: 24,
    minDeskColumns: 3,
    backRowHeight: 44,
}

const CORPORATE_WIDTHS: Record<HqFixedRoomKind, number> = {
    breakroom: 168,
    quarters: 0,
    lobby: 336,
    'chiefs-desk': 216,
    conference: 216,
    golf: 192,
    hoop: 128,
    'punching-bag': 112,
    gym: 152,
    tv: 184,
    balcony: 208,
}

function at(kind: HqSpot['kind'], x: number, index = 0, y = 0): HqSpot {
    return { kind, index, x, y }
}

function corporateDeskSpots(columns: number): HqSpot[] {
    const width = 2 * CORPORATE.roomPadding + columns * CORPORATE.deskColumnWidth
    const spots: HqSpot[] = [at('room-door', width - 12)]
    for (let index = 0; index < columns * 2; index++) {
        const row: 0 | 1 = index < columns ? 0 : 1
        const x = CORPORATE.roomPadding + (index % columns) * CORPORATE.deskColumnWidth + CORPORATE.deskColumnWidth / 2
        const y = row === 0 ? 0 : CORPORATE.backRowHeight
        spots.push({ kind: 'desk-seat', index, x, y, row }, { kind: 'desk-visitor', index, x: x + CORPORATE.deskColumnWidth / 3, y, row })
    }
    return spots
}

function corporateSpots(kind: HqRoomKind, deskColumns: number): HqSpot[] {
    const door = (width: number) => at('room-door', width - 12)
    switch (kind) {
        case 'dept':
        case 'executive':
            return corporateDeskSpots(deskColumns)
        case 'breakroom':
            return [door(CORPORATE_WIDTHS.breakroom), at('coffee-machine', 24), at('water-cooler', 64), at('snack-table', 104), at('couch', 140)]
        case 'quarters':
            return []
        case 'lobby':
            return [at('lobby-door', 40), at('mail-desk', 160), at('coffee-machine', 296)]
        case 'chiefs-desk':
            return [door(CORPORATE_WIDTHS['chiefs-desk']), at('desk-seat', 96), at('desk-visitor', 140, 0), at('desk-visitor', 172, 1)]
        case 'conference':
            return [door(CORPORATE_WIDTHS.conference), ...[0, 1, 2, 3].map((index) => at('conference-chair', 40 + index * 40, index))]
        case 'golf':
            return [door(CORPORATE_WIDTHS.golf), at('putting-green', 96)]
        case 'hoop':
            return [door(CORPORATE_WIDTHS.hoop), at('hoop', 64)]
        case 'punching-bag':
            return [door(CORPORATE_WIDTHS['punching-bag']), at('punching-bag', 56)]
        case 'gym':
            return [door(CORPORATE_WIDTHS.gym), at('weight-bench', 72)]
        case 'tv':
            return [door(CORPORATE_WIDTHS.tv), at('tv-couch', 92)]
        case 'balcony':
            return [door(CORPORATE_WIDTHS.balcony), at('balcony-rail', 120)]
    }
}

export const HQ_CORPORATE_MAP: HqSetMap = {
    storeyHeight: CORPORATE.storeyHeight,
    roofHeight: CORPORATE.roofHeight,
    elevatorWidth: CORPORATE.elevatorWidth,
    deskColumnWidth: CORPORATE.deskColumnWidth,
    roomPadding: CORPORATE.roomPadding,
    minDeskColumns: CORPORATE.minDeskColumns,
    fixedRoomWidths: CORPORATE_WIDTHS,
    activities: HQ_ACTIVITIES,
    spots: corporateSpots,
}

// [CREW-CUBED] Home Base: the mansion's own art on the rooms and spots of the corporate set, with the
// crew's living quarters beside the back hall on the bottom floor
// (docs/crew-cubed/designs/home-base-mansion.md).
const MANSION_BED_WIDTH = 68

// For the living quarters, `beds` is the number of beds: one for each Crew Member the house draws.
function mansionSpots(kind: HqRoomKind, beds: number): HqSpot[] {
    if (kind !== 'quarters') return corporateSpots(kind, beds)
    return Array.from({ length: beds }, (_, index) => at('bed', CORPORATE.roomPadding + index * MANSION_BED_WIDTH + MANSION_BED_WIDTH / 2, index))
}

export const HQ_MANSION_MAP: HqSetMap = { ...HQ_CORPORATE_MAP, bedWidth: MANSION_BED_WIDTH, spots: mansionSpots }

const SET_MAPS: Record<string, HqSetMap> = { corporate: HQ_CORPORATE_MAP, mansion: HQ_MANSION_MAP }

export function hqSetMap(setId: string): HqSetMap {
    return SET_MAPS[setId] ?? HQ_CORPORATE_MAP
}

import { describe, expect, it } from 'vitest'

import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqInput } from './crew-cubed-hq-input.js'
import { HQ_ACTIVITIES, HQ_CORPORATE_MAP, hqRoomWidth, hqSetMap, type HqRoomKind, type HqSetMap } from './crew-cubed-hq-set.js'

// A second set, for tests only: other sizes and spots, to show the building follows the map.
const NARROW: HqSetMap = {
    storeyHeight: 90,
    roofHeight: 30,
    elevatorWidth: 40,
    deskColumnWidth: 50,
    roomPadding: 10,
    minDeskColumns: 2,
    fixedRoomWidths: { breakroom: 80, lobby: 200, 'chiefs-desk': 100, conference: 100, golf: 90, hoop: 60, 'punching-bag': 60, gym: 70, tv: 90, balcony: 100 },
    activities: ['coffee-machine'],
    spots(kind, columns) {
        if (kind === 'dept' || kind === 'executive') return Array.from({ length: columns * 2 }, (_, index) => ({ kind: 'desk-seat' as const, index, x: 10 + (index % columns) * 50, y: index < columns ? 0 : 20 }))
        if (kind === 'lobby') return [{ kind: 'lobby-door', index: 0, x: 5, y: 0 }, { kind: 'mail-desk', index: 0, x: 50, y: 0 }]
        if (kind === 'chiefs-desk') return [{ kind: 'desk-seat', index: 0, x: 30, y: 0 }]
        return [{ kind: 'room-door', index: 0, x: 4, y: 0 }]
    },
}

const sample: HqInput = {
    workspaceName: null,
    depts: [{ id: 'd0', name: 'Sales', createdAt: '2026-01-01' }],
    members: [{ id: 'm0', name: 'Ava', deptId: 'd0', status: 'idle', order: 0, picture: null, look: null }],
    chiefOfStaff: { status: 'idle' },
    healthy: true,
    setId: 'corporate',
}

const DESK_ROOMS: HqRoomKind[] = ['dept', 'executive']
const FIXED_ROOMS: HqRoomKind[] = ['breakroom', 'lobby', 'chiefs-desk', 'conference', 'golf', 'hoop', 'punching-bag', 'gym', 'tv', 'balcony']

describe('the corporate map', () => {
    it('supplies the core spots', () => {
        for (const kind of DESK_ROOMS) {
            const spots = HQ_CORPORATE_MAP.spots(kind, 3).map((spot) => spot.kind)
            for (const core of ['desk-seat', 'desk-visitor', 'room-door'] as const) expect(spots).toContain(core)
            expect(spots.filter((spot) => spot === 'desk-seat')).toHaveLength(6)
        }
        const lobby = HQ_CORPORATE_MAP.spots('lobby', 0).map((spot) => spot.kind)
        expect(lobby).toEqual(expect.arrayContaining(['lobby-door', 'mail-desk']))
    })

    it('offers every activity, each at a spot', () => {
        expect([...HQ_CORPORATE_MAP.activities].sort()).toEqual([...HQ_ACTIVITIES].sort())
        const offered = new Set(FIXED_ROOMS.flatMap((kind) => HQ_CORPORATE_MAP.spots(kind, 0).map((spot) => spot.kind)))
        for (const activity of HQ_ACTIVITIES) expect(offered).toContain(activity)
    })

    it('keeps every spot inside its room', () => {
        for (const kind of [...DESK_ROOMS, ...FIXED_ROOMS]) {
            const width = hqRoomWidth(HQ_CORPORATE_MAP, kind, 4)
            for (const spot of HQ_CORPORATE_MAP.spots(kind, 4)) {
                expect(spot.x).toBeGreaterThanOrEqual(0)
                expect(spot.x).toBeLessThanOrEqual(width)
            }
        }
    })

    it('is the map for an unknown set id', () => {
        expect(hqSetMap('mansion')).toBe(HQ_CORPORATE_MAP)
    })
})

describe('a second set', () => {
    it('moves the building with its map', () => {
        const corporate = hqFloors(sample)
        const narrow = hqFloors(sample, NARROW)
        expect(narrow.width).not.toBe(corporate.width)
        expect(narrow.height).toBe(NARROW.roofHeight + 2 * NARROW.storeyHeight + 2 * NARROW.storeyHeight)
        expect(narrow.elevator.width).toBe(NARROW.elevatorWidth)
        const desk = narrow.floors.find((floor) => floor.kind === 'depts')?.rooms[0]
        expect(desk?.x).toBe(NARROW.elevatorWidth)
        expect(desk?.desks).toHaveLength(2 * NARROW.minDeskColumns)
        expect(desk?.desks[0].x).toBe(NARROW.elevatorWidth + 10)
    })
})

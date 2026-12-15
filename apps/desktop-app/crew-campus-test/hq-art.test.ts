import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { CUBE_NAMES, HQ_CORPORATE_MAP, type HqRoomKind } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'
import bodies from '../src/renderer/src/crew-blocks/hq/cube-bodies.json'

const ART = join(__dirname, '../src/renderer/src/crew-blocks/hq/art/corporate')
const svg = (name: string) => readFileSync(join(ART, `${name}.svg`), 'utf8')
const anchor = (text: string, kind: string, index: number) => {
    const found = new RegExp(`id="spot-${kind}-${index}" cx="([\\d.]+)" cy="([\\d.]+)"`).exec(text)
    return found ? { x: Number(found[1]), y: Number(found[2]) } : null
}
const FIXED: HqRoomKind[] = ['breakroom', 'lobby', 'chiefs-desk', 'conference', 'golf', 'hoop', 'punching-bag', 'gym', 'tv', 'balcony']

describe('the corporate set art', () => {
    it('stays under 300 KB of SVG source', () => {
        const total = readdirSync(ART).filter((name) => name.endsWith('.svg')).reduce((sum, name) => sum + statSync(join(ART, name)).size, 0)
        expect(total).toBeLessThan(300 * 1024)
    })

    it.each(FIXED)('draws an anchor for every spot of the %s room, where the map puts it', (kind) => {
        const text = svg(kind)
        const height = Number(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(text)?.[1])
        for (const spot of HQ_CORPORATE_MAP.spots(kind, 0)) expect(anchor(text, spot.kind, spot.index), `${kind} ${spot.kind}-${spot.index}`).toEqual({ x: spot.x, y: height - spot.y })
        expect(Number(/viewBox="0 0 ([\d.]+)/.exec(text)?.[1])).toBe(HQ_CORPORATE_MAP.fixedRoomWidths[kind as keyof typeof HQ_CORPORATE_MAP.fixedRoomWidths])
    })

    it.each(['dept', 'executive'] as const)('draws the %s wall as one desk column, with its seat and visitor spots', (kind) => {
        const columns = 3
        const spots = HQ_CORPORATE_MAP.spots(kind, columns)
        const seat = spots.find((spot) => spot.kind === 'desk-seat' && spot.index === 0)!
        const visitor = spots.find((spot) => spot.kind === 'desk-visitor' && spot.index === 0)!
        const text = svg(kind)
        expect(text).toContain(`viewBox="0 0 ${HQ_CORPORATE_MAP.deskColumnWidth} ${HQ_CORPORATE_MAP.storeyHeight}"`)
        expect(anchor(text, 'desk-seat', 0)?.x).toBe(seat.x - HQ_CORPORATE_MAP.roomPadding)
        expect(anchor(text, 'desk-visitor', 0)?.x).toBe(visitor.x - HQ_CORPORATE_MAP.roomPadding)
        const door = spots.find((spot) => spot.kind === 'room-door')!
        const width = 2 * HQ_CORPORATE_MAP.roomPadding + columns * HQ_CORPORATE_MAP.deskColumnWidth
        expect(anchor(svg('door'), 'room-door', 0)?.x).toBe(24 - (width - door.x))
    })

    it('puts the elevator stop in the middle of the shaft', () => {
        expect(anchor(svg('elevator'), 'elevator-stop', 0)?.x).toBe(HQ_CORPORATE_MAP.elevatorWidth / 2)
    })
})

describe('cube bodies', () => {
    it('measures every shipped cube and the Chief of Staff', () => {
        expect(Object.keys(bodies.cubes).sort()).toEqual([...CUBE_NAMES].sort())
        for (const cube of [...Object.values(bodies.cubes), bodies.chiefOfStaff]) {
            expect(cube.colour).toMatch(/^#[0-9a-f]{6}$/)
            for (const inset of [cube.l, cube.r, cube.t]) expect(inset).toBeGreaterThanOrEqual(0)
            expect(cube.l + cube.r).toBeLessThan(60)
        }
    })
})

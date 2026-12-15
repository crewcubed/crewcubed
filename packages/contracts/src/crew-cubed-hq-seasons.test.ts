// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { describe, expect, it } from 'vitest'

import { hqHatBox, hqHatOn, hqSeasonalThemesOn, hqSeasonOn } from './crew-cubed-hq-seasons.js'

const on = (month: number, day: number) => new Date(2026, month - 1, day, 12)

describe('Crew HQ seasons', () => {
    it('finds each season on its days, both ends included', () => {
        expect(hqSeasonOn(on(12, 1))).toBe('winter')
        expect(hqSeasonOn(on(12, 25))).toBe('winter')
        expect(hqSeasonOn(on(12, 30))).toBe('winter')
        expect(hqSeasonOn(on(12, 31))).toBe('new-year')
        expect(hqSeasonOn(on(1, 1))).toBe('new-year')
        expect(hqSeasonOn(on(1, 6))).toBe('new-year')
        expect(hqSeasonOn(on(3, 10))).toBe('st-patricks')
        expect(hqSeasonOn(on(3, 17))).toBe('st-patricks')
    })

    it('has no season on the other days', () => {
        for (const [month, day] of [[11, 30], [1, 7], [3, 9], [3, 18], [7, 4]]) expect(hqSeasonOn(on(month, day))).toBeNull()
    })

    it('follows the shared switch: on unless switched off', () => {
        expect(hqSeasonalThemesOn(null)).toBe(true)
        expect(hqSeasonalThemesOn('off')).toBe(false)
        expect(hqHatOn(on(12, 25), true)).toBe('winter')
        expect(hqHatOn(on(12, 25), false)).toBeNull()
    })

    it('puts the hat centred on the head, reaching above it', () => {
        const body = { l: 14, r: 18, t: 3 }
        for (const season of ['winter', 'new-year', 'st-patricks'] as const) {
            const box = hqHatBox(season, body, { width: 50, height: 50 })
            expect(box.left + box.width / 2).toBeCloseTo(body.l + (100 - body.l - body.r) / 2)
            expect(box.top).toBeLessThan(body.t)
            expect(box.top + box.height).toBeGreaterThan(body.t)
        }
    })
})

import { describe, expect, it } from 'vitest'

import { hqSky } from './crew-cubed-hq-sky.js'

const at = (hour: number, minute = 0) => new Date(2026, 11, 14, hour, minute)

describe('hqSky', () => {
    it.each([
        [4, 59, 'night', at(5)],
        [5, 0, 'dawn', at(8)],
        [7, 59, 'dawn', at(8)],
        [8, 0, 'day', at(17)],
        [16, 59, 'day', at(17)],
        [17, 0, 'sunset', at(20)],
        [19, 59, 'sunset', at(20)],
        [20, 0, 'night', new Date(2026, 11, 15, 5)],
        [0, 0, 'night', at(5)],
    ] as const)('at %i:%i is %s until the next change', (hour, minute, phase, next) => {
        expect(hqSky(at(hour, minute))).toEqual({ phase, nextChange: next })
    })

    it('rolls the night over the end of a month', () => {
        expect(hqSky(new Date(2026, 11, 31, 22)).nextChange).toEqual(new Date(2027, 0, 1, 5))
    })
})

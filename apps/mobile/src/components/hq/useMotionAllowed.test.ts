import { motionRule } from './useMotionAllowed'
import { clockNow } from './clock'
import { inside, visibleRect } from './visible'

describe('Crew HQ hidden rule', () => {
    it('hides in the background and under another screen, never for reduced motion', () => {
        expect(motionRule('active', false, false)).toEqual({ hidden: false, reducedMotion: false })
        expect(motionRule('background', false, false).hidden).toBe(true)
        expect(motionRule('inactive', false, false).hidden).toBe(true)
        expect(motionRule('active', true, false).hidden).toBe(true)
        expect(motionRule('active', false, true)).toEqual({ hidden: false, reducedMotion: true })
    })

    it('reads the plane rect on screen from the two scroll offsets', () => {
        const plane = { width: 1000, height: 800 }
        expect(visibleRect({ x: 0, y: 0, width: 400, height: 700 }, plane, { left: 24, top: 100 })).toEqual({ x: 0, y: 0, width: 376, height: 600 })
        expect(visibleRect({ x: 524, y: 300, width: 400, height: 700 }, plane, { left: 24, top: 100 })).toEqual({ x: 500, y: 200, width: 400, height: 600 })
        expect(inside(null, 5, 5)).toBe(true)
    })

    it('sets the sky hour only for a capture', () => {
        const real = new Date(2026, 0, 1, 9, 0)
        expect(clockNow(null, real)).toBe(real)
        expect(clockNow(22, real).getHours()).toBe(22)
    })
})

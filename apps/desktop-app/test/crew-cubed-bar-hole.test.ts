// [CREW-CUBED] The bar's switch takes clicks only through a no-drag hole in the page under it
// (Jason, 2026-12-16, 0.13.16: Crew HQ did nothing). jsdom drops -webkit-app-region, so the script text is read for it.
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { BAR_HOLE_ID, barHoleScript } from '../src/main/crew-cubed/bar-hole-script'
import { BAR_WIDTH } from '../src/shared/crew-blocks/views'

describe('bar hole', () => {
    it('puts one no-drag strip, as wide as the bar, at the top centre of the page', () => {
        const draw = new Function(`${barHoleScript()}; return drawBarHole`)() as () => void
        draw()
        draw()
        const holes = document.querySelectorAll(`#${BAR_HOLE_ID}`)
        expect(holes).toHaveLength(1)
        const hole = holes[0] as HTMLElement
        expect(hole.style.width).toBe(`${BAR_WIDTH}px`)
        expect(hole.style.pointerEvents).toBe('none')
        expect(barHoleScript()).toContain('-webkit-app-region:no-drag')
    })
})

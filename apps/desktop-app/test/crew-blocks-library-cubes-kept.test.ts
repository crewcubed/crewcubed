// [CREW-CUBED] A library picture matched once is known again from the first frame of the next Crew HQ
// (Jason, 2026-12-16: Chief drew with green limbs for 3 s before his own look).
// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('library cubes kept between visits', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.resetModules()
    })

    it('reads a kept match by picture address, its signature left out', async () => {
        localStorage.setItem('crew-cubed.library-cubes', JSON.stringify({ 'https://x.test/library/chief-copy.png': 'chief', 'https://x.test/library/b.png': 3 }))
        const { keptCubeOf } = await import('../src/renderer/src/crew-blocks/hq/libraryCubes')
        expect(keptCubeOf('https://x.test/library/chief-copy.png?sig=new')).toBe('chief')
        expect(keptCubeOf('https://x.test/library/b.png')).toBe(3)
        expect(keptCubeOf('https://x.test/library/never.png')).toBeUndefined()
    })

    it('keeps an inline picture by a short hash, not its whole text', async () => {
        const { keptCubeOf, keepCubeForTest } = await import('../src/renderer/src/crew-blocks/hq/libraryCubes')
        const inline = `data:image/webp;base64,${'A'.repeat(5000)}`
        keepCubeForTest(inline, 'chief')
        expect(keptCubeOf(inline)).toBe('chief')
        expect(localStorage.getItem('crew-cubed.library-cubes')!.length).toBeLessThan(100)
    })

    it('ignores kept values that are not a cube', async () => {
        localStorage.setItem('crew-cubed.library-cubes', JSON.stringify({ 'https://x.test/a.png': 'santa', 'https://x.test/b.png': 999 }))
        const { keptCubeOf } = await import('../src/renderer/src/crew-blocks/hq/libraryCubes')
        expect(keptCubeOf('https://x.test/a.png')).toBeUndefined()
        expect(keptCubeOf('https://x.test/b.png')).toBeUndefined()
    })
})

import { describe, expect, it } from 'vitest'
import { CUBE_NAMES, cubeIndexOf, lookWearingCube, pickedCubeIndex, HASHED_CUBES } from './crew-cubed-cubes.js'

const base = { eyes: 'pill', mouth: 'smile', color: '#0f52ff' } as const

describe('cube faces', () => {
    it('reads back every cube it saves', () => {
        for (let index = 0; index < CUBE_NAMES.length; index++) expect(pickedCubeIndex(lookWearingCube({ ...base }, index))).toBe(index)
    })

    it('keeps the colour and the sticker', () => {
        const saved = lookWearingCube({ ...base, sticker: { kind: 'emoji', emoji: '🙂' } }, 3)
        expect(saved.color).toBe('#0f52ff')
        expect(saved.sticker).toEqual({ kind: 'emoji', emoji: '🙂' })
    })

    it('hashes a coworker nobody dressed from its id', () => {
        expect(pickedCubeIndex(base)).toBeNull()
        expect(cubeIndexOf(base, 0.5)).toBe(20)
        expect(cubeIndexOf(null, 0.999)).toBe(HASHED_CUBES - 1)
    })

    it('ignores a marked look whose number is past the last cube', () => {
        expect(pickedCubeIndex({ eyes: 'line', mouth: 'flat', material: 'knit' })).toBeNull()
    })

    it("offers Chief's cube to pick, and hashes nobody to it", () => {
        const chief = CUBE_NAMES.indexOf('Chief')
        expect(chief).toBe(HASHED_CUBES)
        expect(pickedCubeIndex(lookWearingCube({ eyes: 'pill', mouth: 'none', color: '#000000' }, chief))).toBe(chief)
        for (const hash of [0, 0.5, 0.9999]) expect(cubeIndexOf(null, hash)).toBeLessThan(HASHED_CUBES)
    })
})

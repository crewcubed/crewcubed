import { describe, expect, it } from 'vitest'
import { CUBE_NAMES, cubeIndexOf, HOME_CUBE_NAMES, isHomeCube, lookWearingCube, pickedCubeIndex, pickHidesPicture, HASHED_CUBES } from './crew-cubed-cubes.js'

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

describe('pickHidesPicture', () => {
    const image = { id: 'lib-leo', url: 'https://x/leo.png' }
    const picked = lookWearingCube({ eyes: 'pill', mouth: 'none', color: '#0f52ff' }, 3)
    it('shows a picked cube over a library picture', () => {
        expect(pickHidesPicture({ ...picked, image })).toBe(true)
    })
    it('keeps a photo uploaded for the coworker alone', () => {
        expect(pickHidesPicture({ ...picked, image, upload: image })).toBe(false)
    })
    it('keeps the picture of a coworker with no pick', () => {
        expect(pickHidesPicture({ eyes: 'pill', mouth: 'none', image })).toBe(false)
        expect(pickHidesPicture(null)).toBe(false)
    })

    it("offers the Home Crew's cubes to pick, hashes nobody to one, and keeps every older cube where it was", () => {
        expect(CUBE_NAMES.indexOf('Chief')).toBe(40)
        expect(CUBE_NAMES.slice(41)).toEqual([...HOME_CUBE_NAMES])
        expect(new Set(CUBE_NAMES.map(name => name.toLowerCase())).size).toBe(CUBE_NAMES.length)
        expect(CUBE_NAMES.map((_, index) => isHomeCube(index)).filter(Boolean)).toHaveLength(HOME_CUBE_NAMES.length)
        expect(isHomeCube(CUBE_NAMES.indexOf('Belle'))).toBe(false)
        expect(isHomeCube(CUBE_NAMES.indexOf('Butler'))).toBe(true)
    })
})

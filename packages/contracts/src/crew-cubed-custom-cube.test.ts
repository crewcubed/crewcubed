import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { CUBE_PART_BOXES, CUBE_PART_SIDE, type CubePart } from './crew-cubed-cube-part-boxes.js'
import { cubeColorAt, CUSTOM_CUBE_CLOTHES, CUSTOM_CUBE_COLORS, CUSTOM_CUBE_CODE_MAX, CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_HELD, CUSTOM_CUBE_SIDES, cubeLimbBox, customCubeCode, customCubeFrame, customCubeInHq, customCubeLayers, customCubeOf, customCubeCodeWorn, drawableCubeColor, randomCustomCube, type CubeLimbBox, type CustomCube } from './crew-cubed-custom-cube.js'

const PARTS = resolve(__dirname, '../../../apps/crew-cubed-service/cube-parts')
const plain: CustomCube = { color: '#2b8cf0', face: 'happy', hat: null, clothes: null, held: null }
const every: CustomCube[] = CUSTOM_CUBE_FACES.flatMap(face => [null, ...CUSTOM_CUBE_HATS].flatMap(hat => [null, ...CUSTOM_CUBE_CLOTHES].flatMap(clothes => [null, ...CUSTOM_CUBE_HELD].map(held => ({ ...plain, face, hat, clothes, held })))))

describe('the code of a custom cube', () => {
    it('reads back every cube it writes', () => {
        expect(customCubeCode({ ...plain, hat: 'chef', held: 'mug' })).toBe('1.happy.chef.-.mug.2b8cf0')
        for (const cube of every) {
            expect(customCubeOf(customCubeCode(cube))).toEqual(cube)
            expect(customCubeCode(cube).length).toBeLessThanOrEqual(CUSTOM_CUBE_CODE_MAX)
        }
    })

    it('refuses a part it does not know, a later version and anything else', () => {
        for (const code of ['1.happy.crown.-.-.2b8cf0', '2.happy.-.-.-.2b8cf0', '1.happy.-.-.-', '1.happy.-.-.-.2b8cf0.x', '1.-.-.-.-.2b8cf0', '1.happy.-.-.-.red', '', null, undefined]) expect(customCubeOf(code)).toBeNull()
    })

    it('keeps colors away from pure black and pure white', () => {
        expect(drawableCubeColor('#000000')).toBe('#2c2c2c')
        expect(drawableCubeColor('#ffffff')).toBe('#f2f2f2')
        expect(drawableCubeColor('#2b8cf0')).toBe('#2b8cf0')
        expect(drawableCubeColor(drawableCubeColor('#000010'))).toBe(drawableCubeColor('#000010'))
    })
})

describe('the layers of a custom cube', () => {
    it('stacks them from back to front', () => {
        expect(customCubeLayers({ ...plain, hat: 'cap', clothes: 'suit', held: 'wrench' }).map(layer => layer.part)).toEqual([
            'legs-tint', 'legs-over', 'body-tint', 'body-over', 'face-happy', 'wear-suit', 'hat-cap', 'arms-left-tint', 'arms-left-over', 'grip-wrench-tint', 'grip-wrench-over',
        ])
        expect(customCubeLayers(plain).at(-1)?.part).toBe('arms-rest-over')
    })

    it('leaves the limbs and what it holds to Crew HQ', () => {
        expect(customCubeLayers({ ...plain, hat: 'cap', held: 'mug' }, { limbs: false }).map(layer => layer.part)).toEqual(['body-tint', 'body-over', 'face-happy', 'hat-cap'])
    })

    it('has a picture for every part, inside the square, and no picture nobody draws', () => {
        const drawn = new Set<CubePart>([...every.flatMap(cube => customCubeLayers(cube).map(layer => layer.part)), ...CUSTOM_CUBE_HELD.map(held => `hold-${held}` as const)])
        for (const part of drawn) expect(existsSync(resolve(PARTS, `${part}.webp`)), part).toBe(true)
        const files = readdirSync(PARTS).filter(file => !file.startsWith('limb-')).map(file => file.replace('.webp', ''))
        expect(files.sort()).toEqual([...drawn].sort())
        expect(Object.keys(CUBE_PART_BOXES).sort()).toEqual([...drawn].sort())
        for (const [part, [x, y, width, height]] of Object.entries(CUBE_PART_BOXES)) {
            expect(Math.min(x, y), part).toBeGreaterThanOrEqual(0)
            expect(Math.max(x + width, y + height), part).toBeLessThanOrEqual(CUBE_PART_SIDE)
        }
    })
})

describe('the frame of a custom cube', () => {
    it('is a square around every layer, larger only for what sticks out', () => {
        for (const cube of every) {
            const { x, y, side } = customCubeFrame(cube)
            for (const { part } of customCubeLayers(cube)) {
                const [left, top, width, height] = CUBE_PART_BOXES[part]
                expect(left).toBeGreaterThanOrEqual(x)
                expect(top).toBeGreaterThanOrEqual(y)
                expect(left + width).toBeLessThanOrEqual(x + side)
                expect(top + height).toBeLessThanOrEqual(y + side)
            }
        }
        const [left, , width] = CUBE_PART_BOXES['body-tint']
        for (const cube of every) {
            const { x, side } = customCubeFrame(cube)
            expect(Math.abs(x + side / 2 - (left + width / 2))).toBeLessThanOrEqual(1)
        }
        expect(customCubeFrame(plain).side).toBeLessThan(customCubeFrame({ ...plain, hat: 'chef' }).side)
    })
})

describe('picking a cube', () => {
    it('offers colors that are drawn as they are shown, all around the wheel', () => {
        for (const color of CUSTOM_CUBE_COLORS) expect(drawableCubeColor(color)).toBe(color)
        expect(cubeColorAt(0)).toMatch(/^#ea/)
        for (let hue = 0; hue <= 1; hue += 0.05) expect(cubeColorAt(hue)).toMatch(/^#[0-9a-f]{6}$/)
        expect(cubeColorAt(1)).toBe(cubeColorAt(0))
    })

    it('throws the dice for a cube that can be saved', () => {
        for (const roll of [0, 0.5, 0.999]) {
            const cube = randomCustomCube(() => roll)
            expect(customCubeOf(customCubeCode(cube))).toEqual(cube)
        }
    })
})

describe('the arms and legs of a custom cube in Crew HQ', () => {
    it('start inside the body and end where a character stands', () => {
        const { x, y, scale } = customCubeInHq(1)
        const [left, top, width, height] = CUBE_PART_BOXES['body-tint']
        const body = { left: x - 0.25 + left * scale, right: x - 0.25 + (left + width) * scale, bottom: y - 0.5 + (top + height) * scale }
        const [armL, armR, legL, legR] = (['armL', 'armR', 'legL', 'legR'] as const).map(limb => cubeLimbBox(limb, CUSTOM_CUBE_SIDES)) as [CubeLimbBox, CubeLimbBox, CubeLimbBox, CubeLimbBox]
        for (const limb of [armL, armR, legL, legR]) {
            const joint = limb.left + limb.pivotX * limb.width
            expect(joint).toBeGreaterThan(body.left)
            expect(joint).toBeLessThan(body.right)
            expect(limb.top + limb.pivotY * limb.height).toBeLessThan(body.bottom)
        }
        expect(armL.left).toBeLessThan(body.left)
        expect(armR.left + armR.width).toBeGreaterThan(body.right)
        expect(legL.top + legL.height).toBeCloseTo(1)
        expect(legR.top + legR.height).toBeCloseTo(1)
    })

    it('follow the sides of a wider or a narrower body', () => {
        const at = (limb: 'armL' | 'armR' | 'legL', sides: { l: number; r: number }) => cubeLimbBox(limb, sides).left
        const { l, r } = CUSTOM_CUBE_SIDES
        expect(at('armL', { l: l + 2, r }) - at('armL', { l, r })).toBeCloseTo(0.02)
        expect(at('armR', { l, r: r + 6 }) - at('armR', { l, r })).toBeCloseTo(-0.06)
        expect(cubeLimbBox('armL', { l, r, b: 77 }).left).toBeGreaterThan(at('armL', { l, r }))
        for (const b of [73, 77]) expect(cubeLimbBox('legL', { l, r, b })).toEqual(cubeLimbBox('legL', { l, r }))
        expect(cubeLimbBox('armR', { l, r, b: 73 }).top - cubeLimbBox('armR', { l, r }).top).toBeCloseTo(0.04)
        expect(at('legL', { l: l + 2, r: r + 2 })).toBeCloseTo(at('legL', { l, r }))
    })
})

describe('the cube somebody wears', () => {
    const codes = { 'upload-a-1': '1.happy.-.-.-.2b8cf0' }
    it('is the one its picture was made from', () => {
        expect(customCubeCodeWorn({ image: { id: 'upload-a-1', url: 'https://x.test/a.webp' } }, codes)).toBe(customCubeCode(plain))
        expect(customCubeCodeWorn({ image: { id: 'upload-a-2', url: 'https://x.test/b.webp' } }, codes)).toBeNull()
        expect(customCubeCodeWorn({ image: { id: 'toString', url: 'https://x.test/b.webp' } }, codes)).toBeNull()
        expect(customCubeCodeWorn(null, codes)).toBeNull()
    })
})

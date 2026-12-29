import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { CUBE_CUFFS, CUBE_PART_BOXES, type CubePart } from './crew-cubed-cube-part-boxes.js'
import { CUSTOM_CUBE_CLOTHES, CUSTOM_CUBE_CLOTHES_GROUPS, CUSTOM_CUBE_COLOR_NAMES, CUSTOM_CUBE_COLORS, CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_HELD, CUSTOM_CUBE_PART_NAMES, CUSTOM_CUBE_TEXTURES } from './crew-cubed-custom-cube-parts.js'
import { cubeArmRoom, cubeColorAt, CUSTOM_CUBE_CODE_MAX, CUSTOM_CUBE_SIDES, cubeLimbBox, customCubeArm, customCubeCode, customCubeFrame, customCubeInHq, customCubeLayers, customCubeOf, customCubeCodeWorn, customCubeTorso, drawableCubeColor, randomCustomCube, type CubeLimbBox, type CustomCube } from './crew-cubed-custom-cube.js'

const PARTS = resolve(__dirname, '../../../apps/crew-cubed-service/cube-parts')
const plain: CustomCube = { color: '#2b8cf0', face: 'happy', hat: null, clothes: null, held: null, texture: null }
// Every part, every outfit with every thing in the hand.
const every: CustomCube[] = [
    ...CUSTOM_CUBE_FACES.map(face => ({ ...plain, face })),
    ...CUSTOM_CUBE_HATS.map(hat => ({ ...plain, hat })),
    ...CUSTOM_CUBE_TEXTURES.map(texture => ({ ...plain, texture })),
    ...[null, ...CUSTOM_CUBE_CLOTHES].flatMap(clothes => [null, ...CUSTOM_CUBE_HELD].map(held => ({ ...plain, clothes, held }))),
]

describe('the code of a custom cube', () => {
    it('reads back every cube it writes', () => {
        expect(customCubeCode({ ...plain, hat: 'chef', held: 'mug' })).toBe('1.happy.chef.-.mug.2b8cf0')
        expect(customCubeCode({ ...plain, clothes: 'sari', texture: 'fur' })).toBe('2.happy.-.sari.-.fur.2b8cf0')
        const longest = <Part extends string>(parts: readonly Part[]) => [...parts].sort((a, b) => b.length - a.length)[0] as Part
        for (const cube of [...every, { ...plain, face: longest(CUSTOM_CUBE_FACES), hat: longest(CUSTOM_CUBE_HATS), clothes: longest(CUSTOM_CUBE_CLOTHES), held: longest(CUSTOM_CUBE_HELD), texture: longest(CUSTOM_CUBE_TEXTURES) }]) {
            expect(customCubeOf(customCubeCode(cube))).toEqual(cube)
            expect(customCubeCode(cube).length).toBeLessThanOrEqual(CUSTOM_CUBE_CODE_MAX)
        }
    })

    it('refuses a part it does not know, a later version and anything else', () => {
        for (const code of ['1.happy.sombrero.-.-.2b8cf0', '1.happy.-.-.-.fur.2b8cf0', '2.happy.-.-.-.2b8cf0', '2.happy.-.-.-.silk.2b8cf0', '3.happy.-.-.-.2b8cf0', '1.happy.-.-.-', '1.happy.-.-.-.2b8cf0.x', '1.-.-.-.-.2b8cf0', '1.happy.-.-.-.red', '', null, undefined]) expect(customCubeOf(code)).toBeNull()
    })

    it('keeps colors away from pure black and pure white', () => {
        expect(drawableCubeColor('#000000')).toBe('#2c2c2c')
        expect(drawableCubeColor('#ffffff')).toBe('#f2f2f2')
        expect(drawableCubeColor('#2b8cf0')).toBe('#2b8cf0')
        expect(drawableCubeColor(drawableCubeColor('#000010'))).toBe(drawableCubeColor('#000010'))
    })
})

describe('the layers of a custom cube', () => {
    const parts = (cube: Partial<CustomCube>) => customCubeLayers({ ...plain, ...cube }).map(layer => layer.part)

    it('stacks them from back to front, bare arms in front of the outfit', () => {
        expect(parts({ hat: 'cap', clothes: 'gown', held: 'wrench' })).toEqual(['legs-tint', 'legs-over', 'body-tint', 'body-over', 'face-happy', 'wear-gown', 'hat-cap', 'arms-left-tint', 'arms-left-over', 'grip-wrench-tint', 'grip-wrench-over'])
        expect(parts({}).at(-1)).toBe('arms-rest-over')
        expect(parts({ texture: 'fur' }).slice(2, 4)).toEqual(['body-fur-tint', 'body-fur-over'])
    })

    it('puts the arms into the sleeves, with the fist and what it holds in front', () => {
        expect(parts({ clothes: 'suit' }).slice(-3)).toEqual(['arms-rest-tint', 'arms-rest-over', 'wear-suit'])
        expect(parts({ clothes: 'suit', held: 'mug' }).slice(5)).toEqual(['arms-left-tint', 'arms-left-over', 'grip-mug-tint', 'grip-mug-over', 'raise-suit', 'item-mug', 'grip-mug-tint', 'grip-mug-over'])
        expect(customCubeLayers({ ...plain, clothes: 'suit' }).find(layer => layer.part === 'arms-rest-tint')?.from).toEqual({ y: CUBE_CUFFS.suit })
    })

    it('leaves the limbs and what it holds to Crew HQ', () => {
        expect(customCubeTorso({ ...plain, hat: 'cap', held: 'mug' }).map(layer => layer.part)).toEqual(['body-tint', 'body-over', 'face-happy', 'hat-cap'])
        expect(customCubeTorso({ ...plain, clothes: 'suit' }).at(-1)?.part).toBe('trunk-suit')
        expect(customCubeTorso({ ...plain, clothes: 'gown' }).at(-1)?.part).toBe('wear-gown')
        expect(customCubeArm({ ...plain, clothes: 'suit' }).at(-1)?.part).toBe('sleeve-suit')
        expect(customCubeArm({ ...plain, clothes: 'gown' })).toEqual(customCubeArm(plain))
    })

    it('has a picture for every part, and no picture nobody draws', () => {
        const drawn = new Set<CubePart>([
            ...every.flatMap(cube => [...customCubeLayers(cube), ...customCubeTorso(cube), ...customCubeArm(cube)].map(layer => layer.part)),
            ...CUSTOM_CUBE_HELD.map(held => `hold-${held}` as const),
            ...CUSTOM_CUBE_TEXTURES.map(texture => `swatch-${texture}` as const),
        ])
        for (const part of drawn) expect(existsSync(resolve(PARTS, `${part}.webp`)), part).toBe(true)
        const files = readdirSync(PARTS).filter(file => !file.startsWith('limb-leg-')).map(file => file.replace('.webp', ''))
        expect(files.sort()).toEqual([...drawn].sort())
        expect(Object.keys(CUBE_PART_BOXES).sort()).toEqual([...drawn].sort())
    })

    it('fits in the pictures Crew HQ makes of it: the body with its hat and outfit, and the arm in its sleeve', () => {
        const hq = customCubeInHq(1)
        const arm = cubeArmRoom(1)
        const inside = (part: CubePart, { x, y, scale }: { x: number; y: number; scale: number }, width: number, height: number) => {
            const [left, top, w, h] = CUBE_PART_BOXES[part]
            expect(Math.min(x + left * scale, y + top * scale), part).toBeGreaterThanOrEqual(0)
            expect(x + (left + w) * scale, part).toBeLessThanOrEqual(width)
            expect(y + (top + h) * scale, part).toBeLessThanOrEqual(height)
        }
        for (const cube of every) {
            for (const { part } of customCubeTorso(cube)) inside(part, hq, 1.5, 1.5)
            for (const { part } of customCubeArm(cube)) inside(part, { ...arm, scale: 1 }, arm.width, arm.height)
        }
    })

    it('names every part once, and offers every outfit in one group', () => {
        const lists = [CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_CLOTHES, CUSTOM_CUBE_HELD, CUSTOM_CUBE_TEXTURES]
        expect(Object.keys(CUSTOM_CUBE_PART_NAMES)).toHaveLength(lists.reduce((sum, list) => sum + list.length, 0))
        expect(Object.values(CUSTOM_CUBE_CLOTHES_GROUPS).flat().sort()).toEqual([...CUSTOM_CUBE_CLOTHES].sort())
        expect(new Set(Object.values(CUSTOM_CUBE_COLOR_NAMES)).size).toBe(CUSTOM_CUBE_COLORS.length)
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
        expect(cubeLimbBox('legL', { l, r, custom: true })).toEqual(cubeLimbBox('legL', { l, r }))
        const joint = ({ left, top, width, height, pivotX, pivotY }: CubeLimbBox) => [left + pivotX * width, top + pivotY * height]
        for (const arm of ['armL', 'armR'] as const) joint(cubeLimbBox(arm, { l, r, custom: true })).forEach((place, axis) => expect(place).toBeCloseTo(joint(cubeLimbBox(arm, { l, r }))[axis]!))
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

import { CUBE_NAMES } from '@rerun/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CORE_CUBES, wearOwnCubes } from './core-cubes.js'

afterEach(() => vi.restoreAllMocks())

function world({ refuse = [] as string[], down = false } = {}) {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const given: [unknown, unknown][] = []
    const read = async (operation: string) => {
        if (down) throw new Error('Grace is private')
        if (operation === 'listCoworkerImages') return { images: ['Grace', 'Gem', 'Stella', 'Penny'].map(name => ({ id: `img-${name}`, name })) }
        return { agents: [['a', 'Grace'], ['b', 'Callie'], ['c', 'Stella'], ['d', 'Nora'], ['e', 'constructor'], ['old', 'Grace']].map(([id, name]) => ({ id, name })) }
    }
    const write = async (_: string, input?: { params?: Record<string, unknown>; body?: unknown }) => {
        const id = String(input?.params?.coworkerId)
        if (refuse.includes(id)) throw new Error('no')
        given.push([id, input?.body])
    }
    return { errors, given, run: (ids: string[]) => wearOwnCubes(read, write, 7, ids) }
}

describe('the cubes of a Core Crew', () => {
    it('gives each new one the cube its original wears, and touches nobody else', async () => {
        const w = world()
        await w.run(['a', 'b', 'c', 'd', 'e'])
        expect(w.given).toEqual([['a', { imageId: 'img-Grace' }], ['b', { imageId: 'img-Gem' }], ['c', { imageId: 'img-Stella' }]])
        expect(w.errors).not.toHaveBeenCalled()
    })

    it('goes on when one is refused, and never fails the install', async () => {
        const w = world({ refuse: ['a'] })
        await w.run(['a', 'b'])
        expect(w.given).toEqual([['b', { imageId: 'img-Gem' }]])
        const down = world({ down: true })
        await down.run(['a'])
        expect(down.given).toEqual([])
        expect(down.errors.mock.calls.flat().join(' ')).not.toContain('Grace')
    })

    it('names only cubes, and never the cube of Chief', () => {
        for (const cube of Object.values(CORE_CUBES)) expect(CUBE_NAMES).toContain(cube)
        expect(Object.values(CORE_CUBES)).not.toContain('Chief')
    })
})

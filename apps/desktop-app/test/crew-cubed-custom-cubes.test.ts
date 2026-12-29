// [CREW-CUBED] The cubes customers make (docs/crew-cubed/designs/custom-cubes.md).
import { describe, expect, it, vi } from 'vitest'
import { CodeBook } from '../src/main/crew-cubed/custom-cubes-model'

const CODE = '1.happy.-.-.-.2b8cf0'

function book(answer: (ids: string[]) => Record<string, string> | null, saved = {}) {
    let now = 0
    const ask = vi.fn(async (ids: string[]) => answer(ids))
    const keep = vi.fn()
    return { book: new CodeBook({ saved, most: 2, ask, keep, now: () => now }), ask, keep, wait: (ms: number) => (now += ms) }
}

describe('the cubes the desktop knows', () => {
    it('asks once for a picture, keeps its code and never asks again', async () => {
        const { book: codes, ask, keep } = book(() => ({ a: CODE }))
        expect(await codes.learn(['a', 'a'])).toBe(true)
        expect(await codes.learn(['a'])).toBe(false)
        expect(ask).toHaveBeenCalledTimes(1)
        expect(keep).toHaveBeenCalledWith({ a: CODE })
        expect(codes.codeOf('a')).toBe(CODE)
    })

    it('starts with what the last run kept, with no service', async () => {
        const { book: codes, ask } = book(() => null, { a: CODE })
        expect(codes.codeOf('a')).toBe(CODE)
        await codes.learn(['a'])
        expect(ask).not.toHaveBeenCalled()
    })

    it('asks again later for a picture without a code: it may have been saved a moment ago', async () => {
        let answers: Record<string, string> = {}
        const { book: codes, ask, wait } = book(() => answers)
        await codes.learn(['a'])
        await codes.learn(['a'])
        expect(ask).toHaveBeenCalledTimes(1)
        answers = { a: CODE }
        wait(5_000)
        expect(await codes.learn(['a'])).toBe(true)
    })

    it('asks again at the next read when the service could not answer', async () => {
        const { book: codes, ask } = book(() => null)
        await codes.learn(['a'])
        await codes.learn(['a'])
        expect(ask).toHaveBeenCalledTimes(2)
    })

    it('asks for no more pictures at once than the service takes, and one question at a time for each', async () => {
        const { book: codes, ask } = book(() => ({}))
        await Promise.all([codes.learn(['a', 'b', 'c']), codes.learn(['a', 'b', 'c'])])
        expect(ask.mock.calls.map(([ids]) => ids)).toEqual([['a', 'b'], ['c']])
    })
})

const ADAPT: string = '../src/renderer/src/crew-blocks/hq/adapt'
const { hqFacesFrom } = (await import(ADAPT)) as { hqFacesFrom: (snapshot: object, chiefPicture: string, libraryCubes: Map<string, number>, customCubes: Map<string, object>) => Map<string, object> }
const wearing = (customCube: string) => ({ chief: { agentId: 'c1', status: 'idle' }, agents: [{ id: 'c1', look: null, pictureUrl: 'data:x', pictureTile: 'data:x', pictureKind: 'cutout', cube: null, customCube }] })
const art = { body: 'body', armL: 'al', armR: 'ar', legL: 'll', legR: 'lr' }

describe('a custom cube in Crew HQ', () => {
    it('is its own body, arms and legs, for Chief too', () => {
        expect(hqFacesFrom(wearing(CODE), 'chief.png', new Map(), new Map([[CODE, art]])).get('c1')).toMatchObject({ picture: 'body', whole: true, colour: '#2b8cf0', limbs: { armL: 'al', armR: 'ar', legL: 'll', legR: 'lr' } })
    })

    it('is its color until it is drawn, and the picture of the hub when this app cannot draw it', () => {
        expect(hqFacesFrom(wearing(CODE), 'chief.png', new Map(), new Map()).get('c1')).toMatchObject({ kind: 'plain', colour: '#2b8cf0' })
        expect(hqFacesFrom({ ...wearing('9.x'), chief: null }, 'chief.png', new Map(), new Map()).get('c1')).toMatchObject({ kind: 'cube', picture: 'data:x' })
    })
})

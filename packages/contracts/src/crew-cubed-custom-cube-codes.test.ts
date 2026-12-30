import { describe, expect, it, vi } from 'vitest'
import { CustomCubeBook } from './crew-cubed-custom-cube-codes.js'
import { CUSTOM_CUBE_READ_MAX } from './crew-cubed-custom-cube.js'

const CODE = '1.happy.-.-.-.2b8cf0'
const uploaded = (...ids: string[]) => ids.map(id => ({ image: { id, url: `https://x.test/${id}` }, upload: { id, url: `https://x.test/${id}` } }))

function book(answer: (ids: string[]) => Record<string, string> | null, saved = {}) {
    let now = 0
    const ask = vi.fn(async (ids: string[]) => answer(ids))
    const keep = vi.fn()
    return { book: new CustomCubeBook({ saved, ask, keep, now: () => now }), ask, keep, wait: (ms: number) => (now += ms) }
}

describe('the cubes an app knows', () => {
    it('asks once for a picture, keeps its code and never asks again', async () => {
        const { book: cubes, ask, keep } = book(() => ({ a: CODE }))
        expect(await cubes.learn(uploaded('a', 'a'))).toBe(true)
        expect(await cubes.learn(uploaded('a'))).toBe(false)
        expect(ask).toHaveBeenCalledTimes(1)
        expect(keep).toHaveBeenCalledWith({ a: CODE })
        expect(cubes.codes).toEqual({ a: CODE })
    })

    it('starts with what the last run kept, with no service', async () => {
        const { book: cubes, ask } = book(() => null, { a: CODE })
        await cubes.learn(uploaded('a'))
        expect(cubes.codes).toEqual({ a: CODE })
        expect(ask).not.toHaveBeenCalled()
    })

    it('asks about pictures uploaded for a Crew Member only', async () => {
        const { book: cubes, ask } = book(() => ({}))
        await cubes.learn([null, {}, { image: { id: 'library', url: 'https://x.test/l' } }, { upload: { id: 'kept', url: 'https://x.test/k' } }])
        expect(ask).not.toHaveBeenCalled()
    })

    it('asks again later for a picture without a code: it may have been saved a moment ago', async () => {
        let answers: Record<string, string> = {}
        const { book: cubes, ask, wait } = book(() => answers)
        await cubes.learn(uploaded('a'))
        await cubes.learn(uploaded('a'))
        expect(ask).toHaveBeenCalledTimes(1)
        answers = { a: CODE }
        wait(5_000)
        expect(await cubes.learn(uploaded('a'))).toBe(true)
    })

    it('asks again at the next read when the service could not answer', async () => {
        const { book: cubes, ask } = book(() => null)
        await cubes.learn(uploaded('a'))
        await cubes.learn(uploaded('a'))
        expect(ask).toHaveBeenCalledTimes(2)
    })

    it('asks for no more pictures at once than the service takes, and one question at a time for each', async () => {
        const many = Array.from({ length: CUSTOM_CUBE_READ_MAX + 1 }, (_, i) => `p${i}`)
        const { book: cubes, ask } = book(() => ({}))
        await Promise.all([cubes.learn(uploaded(...many)), cubes.learn(uploaded(...many))])
        expect(ask.mock.calls.map(([ids]) => ids)).toEqual([many.slice(0, CUSTOM_CUBE_READ_MAX), many.slice(CUSTOM_CUBE_READ_MAX)])
    })
})

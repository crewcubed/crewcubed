import { describe, expect, it } from 'vitest'

import { cubesForNames } from './crew-cubed-cube-props.js'
import { hashText } from './crew-cubed-hash.js'

describe('hashText', () => {
    it('is FNV-1a 32-bit', () => {
        expect(hashText('')).toBe(0x811c9dc5)
        expect(hashText('a')).toBe(0xe40c292c)
        expect(hashText('foobar')).toBe(0xbf9cf968)
    })

    it('picks as the inline copy in cubesForNames does', () => {
        const noWords = [[], [], [], [], [], [], []]
        for (const name of ['Zed', 'Ava 0', 'Front Desk', 'Bookkeeper']) {
            expect(cubesForNames([name], noWords)[name]).toBe(hashText(name.toLowerCase()) % noWords.length)
        }
    })
})

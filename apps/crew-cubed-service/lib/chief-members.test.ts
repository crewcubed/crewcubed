import { describe, expect, it } from 'vitest'

import { cubePictureFor } from './chief-members.js'

const library = (...names: string[]) => ({ images: names.map(name => ({ id: `p-${name}`, name })) })
const crew = (...worn: string[]) => ({ agents: worn.map(name => ({ look: { image: { id: `p-${name}` } } })) })
const RESERVED = ['Zee', 'Otto', 'Ruby', 'Magnus', 'Runner', 'Posey']

describe('the cube of a Crew Member the lead makes', () => {
    it('never is a lead, nor one kept for paid templates, even by its name', () => {
        for (const name of [...RESERVED, 'Chief', 'Butler'])
            for (const personal of [true, false]) expect(cubePictureFor(name, library(...RESERVED, 'Chief', 'Butler', 'Leo'), crew(), personal)?.name).toBe('Leo')
    })

    it('is a Home cube in a Personal workspace only', () => {
        const pictures = library('Leo', 'Sage')
        expect(cubePictureFor('Sage', pictures, crew(), true)?.name).toBe('Sage')
        expect(cubePictureFor('Sage', pictures, crew(), false)?.name).toBe('Leo')
        expect(cubePictureFor('Ann', pictures, crew('Leo'), false)?.name).toBe('Leo')
        expect(cubePictureFor('Ann', pictures, crew('Leo'), true)?.name).toBe('Sage')
    })
})

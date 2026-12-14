import { describe, expect, it } from 'vitest'
import { cubesForTemplate } from './crew-cubed-cube-props.js'
import { lookWearingCube } from './crew-cubed-cubes.js'
import { noteSeenCoworkers, templateCubesToWear } from './crew-cubed-template-cubes.js'

describe('template cubes', () => {
    it('only records the coworkers the first time, then finds the fresh ones', () => {
        expect(noteSeenCoworkers(null, ['a', 'b'])).toEqual({ seen: ['a', 'b'], fresh: [] })
        expect(noteSeenCoworkers(['a', 'b'], ['a', 'b', 'c'])).toEqual({ seen: ['a', 'b', 'c'], fresh: ['c'] })
    })

    it('dresses a fresh template coworker in the cube its card showed', () => {
        const agents = [
            { id: 's', name: 'Lead Scout', templateId: 't1' },
            { id: 'c', name: 'Closer', templateId: 't1' },
            { id: 'x', name: 'Lead Scout', templateId: null },
        ]
        const card = cubesForTemplate(['Closer', 'Lead Scout'])
        expect(templateCubesToWear(agents, new Set(['s', 'c', 'x']))).toEqual([
            { id: 's', cube: card['Lead Scout'] },
            { id: 'c', cube: card['Closer'] },
        ])
    })

    it('never replaces a picked cube nor touches a coworker it was not asked about', () => {
        const picked = lookWearingCube({ eyes: 'round', mouth: 'smile', color: '#000000' }, 3)
        const agents = [
            { id: 's', name: 'Lead Scout', templateId: 't1', look: picked },
            { id: 'c', name: 'Closer', templateId: 't1' },
        ]
        expect(templateCubesToWear(agents, new Set(['s']))).toEqual([])
    })

    it('leaves a coworker that wears its own picture, as a Core Crew worker does', () => {
        const agents = [{ id: 'l', name: 'Leo', templateId: 't9', look: { eyes: 'round' as const, mouth: 'smile' as const, image: { id: 'img', url: '/coworker-images/leo.png' } } }]
        expect(templateCubesToWear(agents, new Set(['l']))).toEqual([])
    })
})

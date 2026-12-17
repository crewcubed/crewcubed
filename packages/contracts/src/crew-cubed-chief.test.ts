import { describe, expect, it } from 'vitest'

import { CHIEF_DESCRIPTION, chiefFirst, chiefIdOf, isChiefDescription } from './crew-cubed-chief.js'

const team = [
    { id: 'a1', name: 'Front Desk' },
    { id: 'c1', name: ' Chief ' },
    { id: 'a2', name: 'Bookkeeper' },
]

describe('Chief pinned first', () => {
    it('finds Chief by its name', () => {
        expect(chiefIdOf(team)).toBe('c1')
        expect(chiefIdOf([{ id: 'x', name: 'Chief of Staff' }])).toBeNull()
    })

    it('finds a renamed Chief by the description the install gives him', () => {
        const renamed = [
            { id: 'a1', name: 'Front Desk', description: 'Answers the phone.' },
            { id: 'c1', name: 'Max', description: `  ${CHIEF_DESCRIPTION.toUpperCase()}\n` },
        ]
        expect(chiefIdOf(renamed)).toBe('c1')
        expect(isChiefDescription(null)).toBe(false)
        expect(isChiefDescription('Lead coworker')).toBe(false)
    })

    it('prefers the description over a second Crew Member named Chief', () => {
        const both = [
            { id: 'x', name: 'Chief', description: null },
            { id: 'c1', name: 'Max', description: CHIEF_DESCRIPTION },
        ]
        expect(chiefIdOf(both)).toBe('c1')
    })

    it('keeps a known id while that Crew Member is listed', () => {
        const dock = [{ id: 'a1', name: 'Front Desk' }, { id: 'c1', name: 'Max' }]
        expect(chiefIdOf(dock, 'c1')).toBe('c1')
        expect(chiefIdOf(dock, 'gone')).toBeNull()
        expect(chiefIdOf(team, 'gone')).toBe('c1')
    })

    it('puts Chief first, once', () => {
        expect(chiefFirst(['a2', 'c1', 'a1'], 'c1')).toEqual(['c1', 'a2', 'a1'])
        expect(chiefFirst([], 'c1')).toEqual(['c1'])
        expect(chiefFirst(['a2'], null)).toEqual(['a2'])
    })
})

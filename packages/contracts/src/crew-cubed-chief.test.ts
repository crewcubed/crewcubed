import { describe, expect, it } from 'vitest'

import { BUTLER_DESCRIPTION, CHIEF_DESCRIPTION, chiefFirst, chiefIdOf, isButlerDescription, isChiefDescription, leadOf } from './crew-cubed-chief.js'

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

// docs/crew-cubed/crew-home-plan.md: a Personal workspace is led by Butler.
describe('Butler, the lead of a Personal workspace', () => {
    it('is found by his description, then by his name, and pinned like Chief', () => {
        const home = [
            { id: 'h1', name: 'Holly', description: 'Keeps the calendar.' },
            { id: 'b1', name: 'Jeeves', description: BUTLER_DESCRIPTION },
        ]
        expect(leadOf(home)).toEqual({ id: 'b1', kind: 'butler' })
        expect(chiefIdOf(home)).toBe('b1')
        expect(leadOf([{ id: 'b2', name: ' butler ' }])).toEqual({ id: 'b2', kind: 'butler' })
        expect(isButlerDescription(CHIEF_DESCRIPTION)).toBe(false)
        expect(isChiefDescription(BUTLER_DESCRIPTION)).toBe(false)
    })

    it('never takes the place of Chief in a Work workspace', () => {
        const work = [
            { id: 'x', name: 'Butler', description: BUTLER_DESCRIPTION },
            { id: 'c1', name: 'Chief', description: CHIEF_DESCRIPTION },
        ]
        expect(leadOf(work)).toEqual({ id: 'c1', kind: 'chief' })
        expect(leadOf([{ id: 'a', name: 'Ann' }])).toBeNull()
    })
})

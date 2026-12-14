import { describe, expect, it } from 'vitest'

import { chiefFirst, chiefIdOf } from './crew-cubed-chief.js'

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

    it('puts Chief first, once', () => {
        expect(chiefFirst(['a2', 'c1', 'a1'], 'c1')).toEqual(['c1', 'a2', 'a1'])
        expect(chiefFirst([], 'c1')).toEqual(['c1'])
        expect(chiefFirst(['a2'], null)).toEqual(['a2'])
    })

})

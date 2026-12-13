import { chiefFirst, chiefIdOf, withChiefPinned } from './crew-cubed-chief'

const team = [
    { id: 'a1', name: 'Front Desk' },
    { id: 'c1', name: ' Chief ' },
    { id: 'a2', name: 'Bookkeeper' },
]

function pinsOf(pinned: string[]) {
    const calls: string[] = []
    return {
        calls,
        pins: {
            pinned,
            pin: (id: string) => calls.push(`pin ${id}`),
            unpin: (id: string) => calls.push(`unpin ${id}`),
            reorder: (ids: string[]) => calls.push(`reorder ${ids.join(',')}`),
        },
    }
}

describe('Chief on the phone Home', () => {
    it('finds Chief by its name', () => {
        expect(chiefIdOf(team)).toBe('c1')
        expect(chiefIdOf([{ id: 'x', name: 'Chief of Staff' }])).toBeNull()
    })

    it('puts Chief first, once', () => {
        expect(chiefFirst(['a2', 'c1', 'a1'], 'c1')).toEqual(['c1', 'a2', 'a1'])
        expect(chiefFirst([], 'c1')).toEqual(['c1'])
        expect(chiefFirst(['a2'], null)).toEqual(['a2'])
    })

    it('keeps Chief pinned first whatever the person does', () => {
        const { pins, calls } = pinsOf(['a2'])
        const locked = withChiefPinned(pins, 'c1')
        expect(locked.pinned).toEqual(['c1', 'a2'])
        locked.unpin('c1')
        locked.pin('c1')
        locked.unpin('a2')
        locked.reorder(['a2', 'c1', 'a1'])
        expect(calls).toEqual(['unpin a2', 'reorder a2,a1'])
    })

    it('changes nothing in a workspace without Chief', () => {
        const { pins } = pinsOf(['a2'])
        expect(withChiefPinned(pins, null)).toBe(pins)
    })
})

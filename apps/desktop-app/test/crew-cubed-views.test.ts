// [CREW-CUBED] Conversation view and Crew Campus view (docs/crew-cubed/two-views.md).
import { describe, expect, it } from 'vitest'
import { chatWidth, cleanViews, DEFAULT_DIVIDER, dividerAt, dividerOf, EMPTY_VIEWS, MIN_CAMPUS_WIDTH, MIN_CHAT_WIDTH, viewOf, withDivider, withView } from '../src/shared/crew-blocks/views'

const HUB = 'https://app.crewcubed.com'

describe('the views file', () => {
    it('starts in Conversation view with the default divider', () => {
        expect(viewOf(EMPTY_VIEWS, HUB)).toBe('conversation')
        expect(viewOf(EMPTY_VIEWS, null)).toBe('conversation')
        expect(dividerOf(EMPTY_VIEWS, HUB)).toBe(DEFAULT_DIVIDER)
    })

    it('remembers the view and the divider of each server', () => {
        const views = withDivider(withView(EMPTY_VIEWS, HUB, 'board'), HUB, 0.6)
        expect(viewOf(views, HUB)).toBe('board')
        expect(dividerOf(views, HUB)).toBe(0.6)
        expect(viewOf(views, 'https://other.example')).toBe('conversation')
    })

    it('keeps only what it knows from a file someone else wrote', () => {
        const cleaned = cleanViews({ view: { [HUB]: 'board', bad: 'grid', '': 'board' }, divider: { [HUB]: 3, bad: 'wide' }, pins: 'x' })
        expect(cleaned).toEqual({ view: { [HUB]: 'board' }, divider: { [HUB]: 0.75 } })
        expect(cleanViews(null)).toEqual(EMPTY_VIEWS)
        expect(cleanViews('nope')).toEqual(EMPTY_VIEWS)
    })

    it('drops the oldest server past twenty', () => {
        let views = EMPTY_VIEWS
        for (let index = 0; index < 25; index++) views = withView(views, `https://s${index}.example`, 'board')
        expect(Object.keys(views.view)).toHaveLength(20)
        expect(viewOf(views, 'https://s0.example')).toBe('conversation')
        expect(viewOf(views, 'https://s24.example')).toBe('board')
    })
})

describe('the split of the window', () => {
    it('gives the chat its share, and both parts their least width', () => {
        expect(chatWidth(1600, 0.42)).toBe(672)
        expect(chatWidth(800, 0.25)).toBe(MIN_CHAT_WIDTH)
        expect(chatWidth(800, 0.75)).toBe(800 - MIN_CAMPUS_WIDTH)
    })

    it('does not split a window too narrow for both', () => {
        expect(chatWidth(MIN_CHAT_WIDTH + MIN_CAMPUS_WIDTH - 1, 0.42)).toBeNull()
        expect(chatWidth(MIN_CHAT_WIDTH + MIN_CAMPUS_WIDTH, 0.42)).toBe(MIN_CHAT_WIDTH)
    })

    it('reads a drag as a divider within its limits', () => {
        expect(dividerAt(800, 1600)).toBe(0.5)
        expect(dividerAt(10, 1600)).toBe(0.25)
        expect(dividerAt(1590, 1600)).toBe(0.75)
        expect(dividerAt(Number.NaN, 1600)).toBe(DEFAULT_DIVIDER)
        expect(dividerAt(100, 0)).toBe(DEFAULT_DIVIDER)
    })
})

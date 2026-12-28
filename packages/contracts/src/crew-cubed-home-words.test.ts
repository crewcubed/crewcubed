import { describe, expect, it } from 'vitest'

import { homePack, homeWords, leadLabel, packFor } from './crew-cubed-home-words.js'

describe('the words of a Personal workspace', () => {
    it('says Butler, Home Base and Home Crew', () => {
        expect(homeWords('Chief Needs Your OK')).toBe('Butler Needs Your OK')
        expect(homeWords("Chief's Office")).toBe("Butler's Office")
        expect(homeWords('Chief’s Office')).toBe('Butler’s Office')
        expect(homeWords('Open a workspace in the main window to see its Crew HQ')).toBe('Open a workspace in the main window to see its Home Base')
        expect(homeWords('Crew Cubed · Core Crew')).toBe('Crew Cubed · Home Crew')
        expect(homeWords('Core Crews')).toBe('Home Crews')
        expect(homeWords('This crew is no longer in the Core Crew.')).toBe('This crew is no longer in the Home Crew.')
    })

    it('never leaves half a name behind', () => {
        expect(homeWords('Chief of Staff')).toBe('Butler')
        expect(homeWords("Your Chief of Staff can't be reached right now.")).toBe("Butler can't be reached right now.")
        expect(homeWords('Opens your Chief of Staff with the request typed in.')).toBe('Opens Butler with the request typed in.')
        expect(homeWords('Chiefs and mischief')).toBe('Chiefs and mischief')
        expect(homeWords('Crew Cubed, Crew Member, Dept.')).toBe('Crew Cubed, Crew Member, Dept.')
    })

    it('changes every text of a pack, and nothing else in it', () => {
        const pack = { title: 'Crew HQ', deep: { ask: 'Ask Chief', n: 3, on: true, list: ['Core Crew', 'Other'] }, none: null }
        expect(homePack(pack)).toEqual({ title: 'Home Base', deep: { ask: 'Ask Butler', n: 3, on: true, list: ['Home Crew', 'Other'] }, none: null })
        expect(packFor(pack, 'chief')).toBe(pack)
        expect(packFor(pack, null)).toBe(pack)
        expect(packFor(pack, 'butler').title).toBe('Home Base')
        expect([leadLabel('butler'), leadLabel('chief'), leadLabel(null)]).toEqual(['Butler', 'Chief', 'Chief'])
    })
})

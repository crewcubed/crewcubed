import { describe, expect, it } from 'vitest'

import { homePack, homeWords, leadLabel, packFor, wingWords } from './crew-cubed-home-words.js'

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
        expect(homeWords('Crew Cubed and Crew Member')).toBe('Crew Cubed and Crew Member')
    })

    it('calls a Dept. a Wing, and keeps the full stop only where a sentence ends', () => {
        expect(wingWords('Untitled Dept.')).toBe('Untitled Wing')
        expect(wingWords('No Dept.')).toBe('No Wing')
        expect(wingWords('Dept.')).toBe('Wing')
        expect(wingWords('{name}, {dept}, {status}')).toBe('{name}, {dept}, {status}')
        expect(wingWords('Only an admin of your workspace can change Depts.')).toBe('Only an admin of your workspace can change Wings.')
        expect(wingWords('Your workspace has no Dept. yet. Make one to add a crew.')).toBe('Your workspace has no Wing yet. Make one to add a crew.')
        expect(wingWords('Every Dept., and new ones as you add them')).toBe('Every Wing, and new ones as you add them')
        expect(wingWords('Moved to the Dept. {box}')).toBe('Moved to the Wing {box}')
        expect(wingWords('A Crew Member lives in exactly one Dept. Its handle is its @mention.')).toBe('A Crew Member lives in exactly one Wing. Its handle is its @mention.')
        expect(wingWords('Add, rename or delete Depts. in the desktop app.')).toBe('Add, rename or delete Wings in the desktop app.')
        expect(homeWords('Chief moved it to another Dept. in Crew HQ')).toBe('Butler moved it to another Wing in Home Base')
        expect(wingWords('Department of nothing')).toBe('Department of nothing')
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

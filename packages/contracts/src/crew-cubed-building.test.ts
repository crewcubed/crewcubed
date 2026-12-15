import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GROUP_BOX_KEYS_WITH_CUE, MACHINE_BOX_CUE, MACHINE_BOX_KEYS, buildingPack, crewWords, labelCase } from './crew-cubed-building'

const EN = join(__dirname, '../../i18n/messages/en')
type Pack = { [key: string]: string | Pack }
function texts(tree: Pack, path: string, found: [string, string][]): [string, string][] {
    for (const [key, value] of Object.entries(tree)) {
        if (key === '_context') continue
        const at = `${path}.${key}`
        if (typeof value === 'string') found.push([at, value])
        else texts(value, at, found)
    }
    return found
}
const english = readdirSync(EN)
    .filter((file) => file.endsWith('.json') && !file.startsWith('landing'))
    .flatMap((file) => texts(JSON.parse(readFileSync(join(EN, file), 'utf8')), file.slice(0, -5), []))

describe('Crew Cubed words: Dept. and Crew Member', () => {
    it('renames the whole words only', () => {
        expect(crewWords('Move to Box')).toBe('Move to Dept.')
        expect(crewWords('All Boxes')).toBe('All Depts.')
        expect(crewWords("The Box's members")).toBe("The Dept.'s members")
        expect(crewWords('Moved to the Box.')).toBe('Moved to the Dept.')
        expect(crewWords('Dropbox, Inbox and the message box')).toBe('Dropbox, Inbox and the message box')
        expect(crewWords('New coworker')).toBe('New Crew Member')
        expect(crewWords('Coworkers of this Box')).toBe('Crew Members of this Dept.')
        expect(crewWords("A coworker's chat")).toBe("A Crew Member's chat")
        expect(crewWords(' Coworkers ')).toBe(' Crew ')
    })

    it('never renames a placeholder', () => {
        expect(crewWords('Chat with {coworker} in {box}')).toBe('Chat with {coworker} in {box}')
        expect(crewWords('{count, plural, one {# coworker} other {# coworkers}}')).toBe('{count, plural, one {# Crew Member} other {# Crew Members}}')
        expect(crewWords('{coworkers, plural, one {# coworker} other {# coworkers}}')).toBe('{coworkers, plural, one {# Crew Member} other {# Crew Members}}')
    })

    it('keeps the machine texts, the notes and the {box} argument', () => {
        const pack = { errors: { boxDidNotAnswer: 'The Box did not answer the coworker.' }, builder: { moved: 'Moved to the Box {box}', _context: { moved: 'Box is a group' } } }
        expect(buildingPack(pack)).toEqual({ errors: { boxDidNotAnswer: 'The Box did not answer the Crew Member.' }, builder: { moved: 'Moved to the Dept. {box}', _context: { moved: 'Box is a group' } } })
    })

    it('renames the lowercase group box of the phone settings only', () => {
        expect(buildingPack({ mobileSettings: { preferences: { groupByBox: 'By box', other: 'Tick the box' } } })).toEqual({ mobileSettings: { preferences: { groupByBox: 'By Dept.', other: 'Tick the Box' } } })
    })

    it('knows every English text that reads like the machine', () => {
        const unsorted = english.filter(([key, text]) => /\bBox(es)?\b/.test(text) && MACHINE_BOX_CUE.test(text) && !MACHINE_BOX_KEYS.has(key) && !GROUP_BOX_KEYS_WITH_CUE.has(key))
        expect(unsorted).toEqual([])
        for (const key of MACHINE_BOX_KEYS) expect(english.some(([at]) => at === key), key).toBe(true)
    })
})

describe('Title Case for labels', () => {
    it('capitalises the words of a label, not the small ones inside it', () => {
        expect(labelCase('AI providers')).toBe('AI Providers')
        expect(labelCase('Open links in')).toBe('Open Links In')
        expect(labelCase('Start a conversation')).toBe('Start a Conversation')
        expect(labelCase('Move to {box}')).toBe('Move to {box}')
        expect(labelCase('Sign-in options (beta)')).toBe('Sign-In Options (Beta)')
        expect(labelCase('Create Dept.')).toBe('Create Dept.')
        expect(labelCase('Connect your iPhone')).toBe('Connect Your iPhone')
    })

    it('leaves sentences, long texts, links and plural rules alone', () => {
        expect(labelCase('Copied to the clipboard.')).toBe('Copied to the clipboard.')
        expect(labelCase('Send a message to this Crew Member right now')).toBe('Send a message to this Crew Member right now')
        expect(labelCase('See docs.rerun.build')).toBe('See docs.rerun.build')
        expect(labelCase('{count, plural, one {# day} other {# days}}')).toBe('{count, plural, one {# day} other {# days}}')
        expect(labelCase('Why?')).toBe('Why?')
        expect(labelCase('12 am')).toBe('12 am')
        expect(labelCase('#{computer} is locked')).toBe('#{computer} is locked')
        expect(labelCase('In the chat: <handle></handle>')).toBe('In the chat: <handle></handle>')
        expect(labelCase('the last two weeks')).toBe('the last two weeks')
        expect(labelCase('The code expired, start again')).toBe('The code expired, start again')
    })
})

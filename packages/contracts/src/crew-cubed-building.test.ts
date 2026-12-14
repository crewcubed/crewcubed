import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GROUP_BOX_KEYS_WITH_CUE, MACHINE_BOX_CUE, MACHINE_BOX_KEYS, buildingPack, buildingWords } from './crew-cubed-building'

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

describe('Box becomes Building', () => {
    it('renames the whole words only', () => {
        expect(buildingWords('Move to Box')).toBe('Move to Building')
        expect(buildingWords('All Boxes')).toBe('All Buildings')
        expect(buildingWords("The Box's members")).toBe("The Building's members")
        expect(buildingWords('Dropbox, Inbox and the message box')).toBe('Dropbox, Inbox and the message box')
    })

    it('keeps the machine texts, the notes and the {box} argument', () => {
        const pack = { errors: { boxDidNotAnswer: 'The Box did not answer.' }, builder: { moved: 'Moved to the Box {box}', _context: { moved: 'Box is a group' } } }
        expect(buildingPack(pack)).toEqual({ errors: { boxDidNotAnswer: 'The Box did not answer.' }, builder: { moved: 'Moved to the Building {box}', _context: { moved: 'Box is a group' } } })
    })

    it('knows every English text that reads like the machine', () => {
        const unsorted = english.filter(([key, text]) => /\bBox(es)?\b/.test(text) && MACHINE_BOX_CUE.test(text) && !MACHINE_BOX_KEYS.has(key) && !GROUP_BOX_KEYS_WITH_CUE.has(key))
        expect(unsorted).toEqual([])
        for (const key of MACHINE_BOX_KEYS) expect(english.some(([at]) => at === key), key).toBe(true)
    })
})

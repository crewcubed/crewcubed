import { describe, expect, it } from 'vitest'
import { buildingPattern, buildingTexts, labelTexts } from '../src/main/crew-cubed/building-text'

const byLocale = buildingTexts()
const renamed = (locale: string, text: string) => {
    for (const { source, parts } of byLocale[locale] ?? []) {
        const match = new RegExp(source).exec(text)
        if (match) return parts.map((part) => (typeof part === 'number' ? match[part] : part)).join('')
    }
    return null
}

describe('Building texts of the hosted page', () => {
    it('has patterns for English and the 24 other languages', () => {
        expect(Object.keys(byLocale).sort()).toEqual(['ar', 'bg', 'cs', 'de', 'en', 'es', 'fr', 'he', 'id', 'it', 'ja', 'ko', 'mk', 'ms', 'nl', 'pl', 'pt', 'ro', 'ru', 'sr', 'tr', 'uk', 'vi', 'zh', 'zh-TW'])
        expect(byLocale.zh).not.toEqual(byLocale['zh-TW'])
    })

    it('renames a known text and keeps what fills its placeholder', () => {
        const withName = byLocale.en.find(({ parts }) => parts.length === 2 && parts[1] === 1 && String(parts[0]).endsWith('Dept. '))
        expect(withName).toBeDefined()
        const sample = String(withName!.parts[0]).replace(/Dept\./g, 'Box').replace(/Crew Members/g, 'coworkers').replace(/Crew Member/g, 'coworker') + 'Box Office'
        expect(renamed('en', sample)).toBe(String(withName!.parts[0]) + 'Box Office')
        expect(renamed('en', 'New coworker')).toBe('New Crew Member')
        expect(renamed('fr', 'Nouvelle Box')).toBe('Nouveau Bâtiment')
        expect(renamed('de', 'Neue Box')).toBe('Neues Gebäude')
    })

    it('puts a placeholder back where the rewrite places it', () => {
        const entry = buildingPattern('{count} coworkers moved to the Box {box} by {name}', '{name} moved {count} coworkers to the Building {box}')!
        const match = new RegExp(entry.source).exec('3 coworkers moved to the Box Box Office by Ana')!
        expect(entry.parts.map((part) => (typeof part === 'number' ? match[part] : part)).join('')).toBe('Ana moved 3 coworkers to the Building Box Office')
        const twice = buildingPattern('{a} and {a} in the Box {b}', '{b}: the Building of {a}')!
        const second = new RegExp(twice.source).exec('x and x in the Box Y')!
        expect(twice.parts.map((part) => (typeof part === 'number' ? second[part] : part)).join('')).toBe('Y: the Building of x')
    })

    it('leaves the machine texts, the plural texts and text nobody wrote alone', () => {
        expect(renamed('en', 'The Box did not answer. Try again in a moment.')).toBeNull()
        expect(renamed('en', 'My Box is the best one')).toBeNull()
        expect(renamed('fr', 'Ma Box préférée')).toBeNull()
        for (const all of Object.values(byLocale)) expect(all.every(({ source }) => !/,\s*(plural|select)/.test(source))).toBe(true)
    })

    it('marks the one-word texts', () => {
        expect(byLocale.en.filter(({ oneWord }) => oneWord).map(({ source }) => source).sort()).toEqual(['^Box$', '^Boxes$'])
    })
})

describe('Label texts of the hosted page', () => {
    it("writes the library's credit line with a capital Team", () => {
        expect(labelTexts()['Crew Cubed team']).toBe('Crew Cubed Team')
    })
})

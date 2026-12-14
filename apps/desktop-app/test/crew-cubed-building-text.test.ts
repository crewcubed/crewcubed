import { describe, expect, it } from 'vitest'
import { buildingTexts } from '../src/main/crew-cubed/building-text'

const all = buildingTexts()
const renamed = (text: string) => {
    for (const { source, parts } of all) {
        const match = new RegExp(source).exec(text)
        if (match) return parts.map((part) => (typeof part === 'number' ? match[part] : part)).join('')
    }
    return null
}

describe('Building texts of the hosted page', () => {
    it('renames a known text and keeps what fills its placeholder', () => {
        const withName = all.find(({ parts }) => parts.length === 2 && parts[1] === 1 && String(parts[0]).endsWith('Building '))
        expect(withName).toBeDefined()
        const sample = String(withName!.parts[0]).replace(/Building/g, 'Box') + 'Box Office'
        expect(renamed(sample)).toBe(String(withName!.parts[0]) + 'Box Office')
    })

    it('leaves the machine texts, the plural texts and text nobody wrote alone', () => {
        expect(renamed('The Box did not answer. Try again in a moment.')).toBeNull()
        expect(renamed('My Box is the best one')).toBeNull()
        expect(all.every(({ source }) => !/,\s*(plural|select)/.test(source))).toBe(true)
        expect(all.every(({ parts }) => parts.some((part) => typeof part === 'string' && /\bBuildings?\b/.test(part)))).toBe(true)
    })

    it('marks the one-word texts', () => {
        expect(all.filter(({ oneWord }) => oneWord).map(({ source }) => source).sort()).toEqual(['^Box$', '^Boxes$'])
    })
})

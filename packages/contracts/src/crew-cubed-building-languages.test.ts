import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs of the repo's i18n check, without types
import { problemsOf } from '../../../scripts/i18n/catalog.mjs'
import { MACHINE_BOX_KEYS, rewrittenPack, rewrittenText, textHash, type BuildingRewrites } from './crew-cubed-building'

// [CREW-CUBED] docs/crew-cubed/building-languages.md
const ROOT = join(__dirname, '../../..')
const MESSAGES = join(ROOT, 'packages/i18n/messages')
const REWRITES = join(ROOT, 'apps/mobile/crew-cubed/building-texts')

// Accepted forms of the word in each language, inflections included.
const BUILDING_FORMS: Record<string, RegExp> = {
    fr: /Bâtiment/i, es: /Edificio/i, pt: /Prédio/i, de: /Gebäude/i, tr: /Bina/i, ar: /مب[نا]/, zh: /大楼/, 'zh-TW': /大樓/,
    he: /בניי?[נן]/, ko: /건물/, ro: /Clădir/i, uk: /Будів(л|ель)/i, nl: /Gebouw/i, vi: /Tòa nhà/i, ja: /ビル/, it: /Edifici/i, ru: /Здани/i, bg: /Сград/i,
    sr: /Зград/i, mk: /Зград/i, cs: /Budov/i, pl: /Budyn(ek|k)/i, id: /Gedung/i, ms: /Bangunan/i,
}

type Tree = { [key: string]: string | Tree }
function texts(tree: Tree, path: string, found: Map<string, string>): Map<string, string> {
    for (const [key, value] of Object.entries(tree)) {
        if (key === '_context') continue
        const at = `${path}.${key}`
        if (typeof value === 'string') found.set(at, value)
        else texts(value, at, found)
    }
    return found
}
const pack = (locale: string) => {
    const found = new Map<string, string>()
    for (const file of readdirSync(join(MESSAGES, locale))) {
        if (!file.endsWith('.json') || file.startsWith('landing')) continue
        texts(JSON.parse(readFileSync(join(MESSAGES, locale, file), 'utf8')), file.slice(0, -5), found)
    }
    return found
}
const english = pack('en')
const renamedKeys = [...english].filter(([key, text]) => /\bBox(es)?\b/.test(text) && !MACHINE_BOX_KEYS.has(key)).map(([key]) => key)
const locales = readdirSync(MESSAGES).filter((name) => name !== 'en' && existsSync(join(MESSAGES, name, 'common.json')))
const rewritesOf = (locale: string): BuildingRewrites => JSON.parse(readFileSync(join(REWRITES, `${locale}.json`), 'utf8'))
const outsidePlaceholders = (text: string) => text.replace(/\{[A-Za-z0-9_]+\}/g, '')

describe('Building in the other languages', () => {
    it('hashes like the files were written', () => {
        expect(textHash('')).toBe('811c9dc5')
        expect(textHash('Nouvelle Box')).toMatch(/^[0-9a-f]{8}$/)
    })

    it('applies a rewrite only to the text it was written from', () => {
        const rewrites = { 'a.b': { from: textHash('Nouvelle Box'), to: 'Nouveau Bâtiment' } }
        expect(rewrittenText(rewrites, 'a.b', 'Nouvelle Box')).toBe('Nouveau Bâtiment')
        expect(rewrittenText(rewrites, 'a.b', 'Nouvelle Boîte')).toBeNull()
        expect(rewrittenPack({ b: 'Nouvelle Box', _context: { b: 'note' } }, rewrites, 'a')).toEqual({ b: 'Nouveau Bâtiment', _context: { b: 'note' } })
    })

    it.each(locales)('%s: every renamed text is written, current, and well formed', (locale) => {
        const own = pack(locale)
        const rewrites = rewritesOf(locale)
        const problems: string[] = []
        for (const key of renamedKeys) {
            const text = own.get(key)
            const rewrite = rewrites[key]
            if (text === undefined) continue
            if (!rewrite) problems.push(`${key}: no rewrite (write it, see building-languages.md)`)
            else if (rewrite.from !== textHash(text)) problems.push(`${key}: stale, Rerun changed the text (write it again)`)
        }
        for (const [key, { to }] of Object.entries(rewrites)) {
            const text = own.get(key)
            if (MACHINE_BOX_KEYS.has(key)) problems.push(`${key}: a machine text keeps Box`)
            if (text === undefined) continue
            problems.push(...problemsOf({ key, source: text, translation: to, locale, glossary: {} }))
            if (/\bBox(es)?\b/.test(outsidePlaceholders(to))) problems.push(`${key}: still says Box`)
            if (!BUILDING_FORMS[locale]?.test(to)) problems.push(`${key}: no form of the word`)
        }
        const byText = new Map<string, string>()
        for (const [key, { to }] of Object.entries(rewrites)) {
            const text = own.get(key)
            if (text === undefined) continue
            const earlier = byText.get(text)
            if (earlier !== undefined && earlier !== to) problems.push(`${key}: "${text}" is rewritten two ways`)
            byText.set(text, to)
        }
        expect(problems.map((problem) => `${locale}: ${problem}`)).toEqual([])
    })
})

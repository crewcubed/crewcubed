import { MACHINE_BOX_KEYS, crewWords, labelCase, rewrittenText, type BuildingRewrites } from '@rerun/contracts'

// [CREW-CUBED] Building (docs/crew-cubed/building-rename.md, building-languages.md). Rerun's texts that say
// Box for a group of coworkers, in every language, each as a pattern matching a whole text of the hosted
// page, with its Building text in pieces: a literal, or the number of the capture holding what filled a
// placeholder (a Building's name, a count), put back untouched wherever the rewrite places it.

type Tree = { [key: string]: string | Tree }
const packs = import.meta.glob<{ default: Tree }>('../../../../../packages/i18n/messages/*/*.json', { eager: true })
// Keyed by locale: the bundler rewrites the paths it was given.
const rewrites = Object.fromEntries(
    Object.entries(import.meta.glob<{ default: BuildingRewrites }>('../../../../../apps/mobile/crew-cubed/building-texts/*.json', { eager: true })).map(([file, json]) => [file.split('/').pop()!.slice(0, -'.json'.length), json.default]),
)

export type BuildingText = { source: string; parts: (string | number)[]; oneWord: boolean }

const WORD = /(^|[^A-Za-z])(Box(es)?|[Cc]oworkers?)([^A-Za-z]|$)/
const ICU = /\{\s*\w+\s*,\s*(plural|select|selectordinal)\b/
const PLACEHOLDER = /(\{[^{}]+\})/

function texts(tree: Tree, path: string, found: [string, string][]): [string, string][] {
    for (const [key, value] of Object.entries(tree)) {
        if (key === '_context') continue
        const at = `${path}.${key}`
        if (typeof value === 'string') found.push([at, value])
        else texts(value, at, found)
    }
    return found
}

function pieces(text: string): string[] {
    return text.trim().replaceAll("''", "'").split(PLACEHOLDER).filter((piece) => piece !== '')
}

export function buildingPattern(text: string, renamed: string): BuildingText | null {
    const from = pieces(text)
    if (!from.some((piece) => !piece.startsWith('{') && WORD.test(piece))) return null
    const captures = new Map<string, number>()
    let capture = 0
    for (const piece of from) {
        if (!piece.startsWith('{')) continue
        capture += 1
        if (!captures.has(piece)) captures.set(piece, capture)
    }
    const escape = (piece: string) => piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const source = '^' + from.map((piece) => (piece.startsWith('{') ? '(.+?)' : escape(piece))).join('') + '$'
    const parts = pieces(renamed).map((piece) => (piece.startsWith('{') ? (captures.get(piece) ?? piece) : piece))
    return { source, parts, oneWord: /^Box(es)?$/.test(text.trim()) }
}

// Patterns of each language, keyed as the hosted page writes <html lang>.
export function buildingTexts(): Record<string, BuildingText[]> {
    const byLocale: Record<string, Map<string, BuildingText>> = {}
    for (const [file, pack] of Object.entries(packs)) {
        const [locale, name] = file.split('/').slice(-2)
        const namespace = name.slice(0, -'.json'.length)
        if (namespace.startsWith('landing')) continue
        const own = rewrites[locale]
        if (locale !== 'en' && !own) continue
        for (const [key, text] of texts(pack.default, namespace, [])) {
            if (ICU.test(text) || (locale !== 'en' && MACHINE_BOX_KEYS.has(key))) continue
            const renamed = locale === 'en' ? labelCase(crewWords(text, MACHINE_BOX_KEYS.has(key))) : rewrittenText(own, key, text)
            const built = renamed === null || renamed === text ? null : buildingPattern(text, renamed)
            if (built) (byLocale[locale] ??= new Map()).set(built.source, built)
        }
    }
    return Object.fromEntries(Object.entries(byLocale).map(([locale, built]) => [locale, [...built.values()]]))
}

// English labels with no placeholder and no Box or coworker, in Title Case (crew-dept-words.md), looked up whole:
// the page checks every text against one table instead of trying thousands of patterns.
export function labelTexts(): Record<string, string> {
    const cased: Record<string, string> = {}
    for (const [file, pack] of Object.entries(packs)) {
        const [locale, name] = file.split('/').slice(-2)
        const namespace = name.slice(0, -'.json'.length)
        if (locale !== 'en' || namespace.startsWith('landing')) continue
        for (const [, text] of texts(pack.default, namespace, [])) {
            if (text.includes('{') || WORD.test(text)) continue
            const label = labelCase(text).trim()
            if (label !== text.trim()) cased[text.trim()] = label
        }
    }
    // Seasonal themes (docs/crew-cubed/crew-hq.md, "Seasonal hats"): Rerun's holiday switch, renamed, as
    // Crew HQ's hats follow it too.
    cased['Holiday theme'] = labelCase('Seasonal themes').trim()
    cased['Santa hats and snow, until January 6'] = 'Hats and snow on the days of each season'
    // The library's credit line, "{brand} team" with our organization's name filled in.
    cased['Crew Cubed team'] = 'Crew Cubed Team'
    // The library is the Crew Library (Jason, 2026-12-17): its sidebar row, its title, its search and its call to browse.
    cased['Templates'] = 'Crew Library'
    cased['Template library'] = 'Crew Library'
    // The invitation offers the Depts. themselves (invite-depts-script.ts).
    cased['None, assign later'] = 'Choose Depts.'
    cased['Browse templates'] = 'Open Crew Library'
    cased['Search templates'] = 'Search Crew Library'
    return cased
}

import { MACHINE_BOX_KEYS, buildingWords } from '@rerun/contracts'

// [CREW-CUBED] Building (docs/crew-cubed/building-rename.md). Rerun's English texts that say Box for a
// group of coworkers, each as a pattern matching a whole text of the hosted page, with the renamed text
// in pieces: a literal, or the number of the capture holding what filled a placeholder (a Building's
// name, a count), put back untouched.

type Tree = { [key: string]: string | Tree }
const packs = import.meta.glob<{ default: Tree }>('../../../../../packages/i18n/messages/en/*.json', { eager: true })

export type BuildingText = { source: string; parts: (string | number)[]; oneWord: boolean }

const WORD = /\bBox(es)?\b/
const ICU = /\{\s*\w+\s*,\s*(plural|select|selectordinal)\b/

function texts(tree: Tree, path: string, found: [string, string][]): [string, string][] {
    for (const [key, value] of Object.entries(tree)) {
        if (key === '_context') continue
        const at = `${path}.${key}`
        if (typeof value === 'string') found.push([at, value])
        else texts(value, at, found)
    }
    return found
}

export function buildingTexts(): BuildingText[] {
    const escape = (part: string) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const bySource = new Map<string, BuildingText>()
    for (const [file, pack] of Object.entries(packs)) {
        const namespace = file.split('/').pop()!.slice(0, -'.json'.length)
        if (namespace.startsWith('landing')) continue
        for (const [key, text] of texts(pack.default, namespace, [])) {
            if (MACHINE_BOX_KEYS.has(key) || ICU.test(text)) continue
            const pieces = text.trim().replaceAll("''", "'").split(/(\{[^{}]+\})/).filter((piece) => piece !== '')
            if (!pieces.some((piece) => !piece.startsWith('{') && WORD.test(piece))) continue
            let capture = 0
            const source = '^' + pieces.map((piece) => (piece.startsWith('{') ? '(.+?)' : escape(piece))).join('') + '$'
            const parts = pieces.map((piece) => (piece.startsWith('{') ? ++capture : buildingWords(piece)))
            bySource.set(source, { source, parts, oneWord: /^Box(es)?$/.test(text.trim()) })
        }
    }
    return [...bySource.values()]
}

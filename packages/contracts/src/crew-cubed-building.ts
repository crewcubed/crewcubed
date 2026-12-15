// [CREW-CUBED] "Box" becomes "Dept." in English (docs/crew-cubed/crew-dept-words.md, was Building). Rerun's English
// texts say Box for a group of coworkers, except these, where the Box is the machine: they keep it.
export const MACHINE_BOX_KEYS: ReadonlySet<string> = new Set([
    'chat.receipt.keys.note',
    'connections.remove.nothingRuns',
    'dialogs.agentShare.sentBy',
    'dialogs.agentShare.sentBySomeone',
    'errors.fileChangedOnBox',
    'errors.boxDidNotAnswer',
    'files.editor.conflictTitle',
    'kit.chat.table.boxDatabase',
    'mobileCards.table.boxDatabase',
    'mobileHitl.secret.storedNote',
    'mobileHitl.receipts.storedOnBox',
])

// Texts that read like the machine but mean the group ("the Box is open to the workspace").
export const GROUP_BOX_KEYS_WITH_CUE: ReadonlySet<string> = new Set(['dialogs.members.boxes.everyone.description'])

// What makes a text read like the machine: a new one must land in one of the two lists above.
export const MACHINE_BOX_CUE = /\bon (?:the|your|its|this|a|their) Box\b|\byour own Box\b|\bBox database\b|\bthe Box did not\b|\bfrom the Box\b/i

// Crew Cubed's words in English (docs/crew-cubed/crew-dept-words.md, Jason 2026-12-14): a group of coworkers is a
// Dept. (it was a Building, D12), one coworker a Crew Member, and a heading that says only "Coworkers" says Crew.
export function crewWords(text: string, keepBox = false): string {
    if (/^\s*Coworkers\s*$/.test(text)) return text.replace('Coworkers', 'Crew')
    // A placeholder's own name ("{coworker}", "{box}") is matched first and put back as it is.
    return text
        .replace(/(\{\s*\w+)|\b(Box(?:es)?|[Cc]oworkers?)\b/g, (_whole, placeholder: string | undefined, word: string) => placeholder ?? (keepBox && word.startsWith('Box') ? word : CREW_WORDS[word.toLowerCase()]))
        .replace(/(Depts?)\.\./g, '$1.')
}

const CREW_WORDS: Record<string, string> = { box: 'Dept.', boxes: 'Depts.', coworker: 'Crew Member', coworkers: 'Crew Members' }

// Title Case for a label (Jason 2026-12-14: "AI providers" is "AI Providers"): a short text that is not a sentence
// (five words at most, starting with a capital, no comma, no ending stop, no tag) gets a capital on every word but the
// small ones inside it. A fragment set inside a sentence starts lowercase or with a placeholder and stays as written,
// and so do a placeholder, a tag and a word that already holds a capital inside it ("iOS", "AI").
export function labelCase(text: string): string {
    const trimmed = text.trim()
    const words = trimmed.split(/\s+/)
    const sentence = /[.?!:…]$/.test(trimmed) && !/\bDepts?\.$/.test(trimmed)
    if (!trimmed || words.length > 5 || trimmed.length > 48 || sentence || /^[a-z{#<]/.test(trimmed) || /\n|,|\w\.\w|:\/\/|<\w/.test(trimmed)) return text
    const last = words.length - 1
    const cased = words.map((word, index) => {
        if (/[{}<>]/.test(word) || word === 'am' || word === 'pm' || /[A-Z]/.test(word.replace(/(^|-)([^A-Za-z]*)[A-Z]/g, '$1$2'))) return word
        if (index !== 0 && index !== last && SMALL_WORDS.has(word)) return word
        return word.replace(/(^|-)([^A-Za-z]*)([a-z])/g, (_whole, dash: string, lead: string, letter: string) => dash + lead + letter.toUpperCase())
    })
    return text.replace(trimmed, () => cased.join(' '))
}

const SMALL_WORDS: ReadonlySet<string> = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'as', 'at', 'by', 'in', 'of', 'on', 'per', 'to', 'via', 'vs', 'from', 'with', 'into'])

// Lowercase "box" usually means a text field or the machine; these few texts use it for the group.
export const LOWERCASE_GROUP_BOX_KEYS: ReadonlySet<string> = new Set(['mobileSettings.preferences.groupByBox'])

type Pack = { [key: string]: string | Pack }

// An English pack with its group-meaning Box texts renamed; `_context` notes and machine texts kept.
export function buildingPack<T extends object>(pack: T): T {
    const walk = (tree: Pack, path: string): Pack =>
        Object.fromEntries(
            Object.entries(tree).map(([key, value]) => {
                const at = path ? `${path}.${key}` : key
                if (key === '_context') return [key, value]
                if (typeof value === 'string') return [key, labelCase(MACHINE_BOX_KEYS.has(at) ? crewWords(value, true) : crewWords(LOWERCASE_GROUP_BOX_KEYS.has(at) ? value.replace(/\bbox\b/, 'Box') : value))]
                return [key, walk(value, at)]
            }),
        )
    return walk(pack as unknown as Pack, '') as unknown as T
}

// The other languages (docs/crew-cubed/building-languages.md): each text rewritten whole, kept only while
// the pack's text is still the one it was written from.
export type BuildingRewrites = Readonly<Record<string, { from: string; to: string }>>

// FNV-1a, 32 bits, over UTF-16 code units, as 8 hex digits: the pack text a rewrite was written from.
export function textHash(text: string): string {
    let hash = 0x811c9dc5
    for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0
    return hash.toString(16).padStart(8, '0')
}

export function rewrittenText(rewrites: BuildingRewrites | undefined, key: string, text: string): string | null {
    const rewrite = rewrites?.[key]
    return rewrite && rewrite.from === textHash(text) ? rewrite.to : null
}

// A pack with its rewrites applied, keys under `prefix` (a namespace's name) only; nothing added.
export function rewrittenPack<T extends object>(pack: T, rewrites: BuildingRewrites | undefined, prefix = ''): T {
    if (!rewrites) return pack
    const walk = (tree: Pack, path: string): Pack =>
        Object.fromEntries(
            Object.entries(tree).map(([key, value]) => {
                const at = path ? `${path}.${key}` : key
                if (key === '_context') return [key, value]
                if (typeof value === 'string') return [key, rewrittenText(rewrites, at, value) ?? value]
                return [key, walk(value, at)]
            }),
        )
    return walk(pack as unknown as Pack, prefix) as unknown as T
}

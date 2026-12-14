// [CREW-CUBED] "Box" becomes "Building" in English (docs/crew-cubed/building-rename.md). Rerun's English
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

export function buildingWords(text: string): string {
    return text.replace(/\bBoxes\b/g, 'Buildings').replace(/\bBox\b/g, 'Building')
}

type Pack = { [key: string]: string | Pack }

// An English pack with its group-meaning Box texts renamed; `_context` notes and machine texts kept.
export function buildingPack<T extends object>(pack: T): T {
    const walk = (tree: Pack, path: string): Pack =>
        Object.fromEntries(
            Object.entries(tree).map(([key, value]) => {
                const at = path ? `${path}.${key}` : key
                if (key === '_context') return [key, value]
                if (typeof value === 'string') return [key, MACHINE_BOX_KEYS.has(at) ? value : buildingWords(value)]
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

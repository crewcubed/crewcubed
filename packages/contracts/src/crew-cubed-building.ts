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

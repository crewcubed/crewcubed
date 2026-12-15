import { createHash } from 'node:crypto'

// Our part of Chief's soul sits between these markers. A later reconcile replaces the block only while its
// text equals a version listed in rules-versions.json, so a customer's own edits are never overwritten.
export const RULES_BLOCK = /<!-- crew-cubed:rules v(\d+) -->[\s\S]*?<!-- \/crew-cubed:rules -->/g

export type RulesBlock = { version: number; text: string; sha256: string }

export function rulesBlocks(soul: string): RulesBlock[] {
    return [...soul.matchAll(RULES_BLOCK)].map(match => ({ version: Number(match[1]), text: match[0], sha256: createHash('sha256').update(match[0]).digest('hex') }))
}

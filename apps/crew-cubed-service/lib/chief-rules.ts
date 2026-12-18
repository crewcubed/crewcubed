// [CREW-CUBED] Keeps every live Chief on our latest rules block (chief/soul.md), checked by the hourly guide sweep.
// A block is replaced only while its text is a version we shipped (rules-versions.json): a Chief whose block a
// customer edited, or one with no block at all, is left as it is.
import { createHash } from 'node:crypto'
import { chiefIdOf } from '@rerun/contracts'
import { z } from 'zod'

import { RULES_BLOCK_TEXT, RULES_VERSION } from '../chief/rules-block.generated.js'
import shipped from '../chief/rules-versions.json' with { type: 'json' }
import type { OrgCall } from './hub.js'

export { RULES_VERSION }

export type RulesOutcome = 'current' | 'updated' | 'edited' | 'unmarked' | 'noChief'

const BLOCK = /<!-- crew-cubed:rules v(\d+) -->[\s\S]*?<!-- \/crew-cubed:rules -->/g
const crewList = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish() })) })
const withSoul = z.looseObject({ soul: z.string().nullish() })

export function upgradeRules(soul: string): { soul: string; outcome: Exclude<RulesOutcome, 'noChief'> } {
    let found = false
    let edited = false
    let changed = false
    const next = soul.replace(BLOCK, (text, version: string) => {
        found = true
        const ours = (shipped as Record<string, string>)[version] === createHash('sha256').update(text).digest('hex')
        if (!ours) {
            edited = true
            return text
        }
        if (Number(version) === RULES_VERSION) return text
        changed = true
        return RULES_BLOCK_TEXT
    })
    if (!found) return { soul, outcome: 'unmarked' }
    return { soul: next, outcome: changed ? 'updated' : edited ? 'edited' : 'current' }
}

export async function bringChiefRulesUpToDate(org: OrgCall, workspaceId: number): Promise<RulesOutcome> {
    const chiefId = chiefIdOf(crewList.parse(await org('listCoworkers', { params: { workspaceId } })).agents)
    if (!chiefId) return 'noChief'
    const { soul } = withSoul.parse(await org('getCoworker', { params: { workspaceId, coworkerId: chiefId } }))
    const { soul: next, outcome } = upgradeRules(soul ?? '')
    if (outcome === 'updated') await org('updateCoworker', { params: { workspaceId, coworkerId: chiefId }, body: { soul: next } })
    return outcome
}

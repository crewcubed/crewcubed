import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

const OLD = '<!-- crew-cubed:rules v1 -->\nold rules\n<!-- /crew-cubed:rules -->'
vi.mock('../chief/rules-versions.json', async original => {
    const real = (await original<{ default: Record<string, string> }>()).default
    return { default: { ...real, 1: createHash('sha256').update('<!-- crew-cubed:rules v1 -->\nold rules\n<!-- /crew-cubed:rules -->').digest('hex') } }
})

const { bringChiefRulesUpToDate, upgradeRules, RULES_VERSION } = await import('./chief-rules')
const { RULES_BLOCK_TEXT } = await import('../chief/rules-block.generated')
type OrgCall = Parameters<typeof bringChiefRulesUpToDate>[0]

function fakeOrg(soul: string | null, crew = [{ id: 'chief', name: 'Chief' }]) {
    const writes: unknown[] = []
    const org = (async (operation: string, input?: { body?: { soul?: string } }) => {
        if (operation === 'listCoworkers') return { agents: crew }
        if (operation === 'getCoworker') return { soul }
        if (operation === 'updateCoworker') return writes.push(input?.body)
        throw new Error(`unexpected ${operation}`)
    }) as unknown as OrgCall
    return { org, writes }
}

describe("Chief's rules in a live workspace", () => {
    it('replaces an older block we shipped and keeps the rest of the soul', () => {
        const { soul, outcome } = upgradeRules(`${OLD}\n\nThe owner's own notes.`)
        expect(outcome).toBe('updated')
        expect(soul).toBe(`${RULES_BLOCK_TEXT}\n\nThe owner's own notes.`)
        expect(RULES_BLOCK_TEXT).toContain(`<!-- crew-cubed:rules v${RULES_VERSION} -->`)
    })

    it('leaves the latest block, an edited block and an unmarked soul alone', () => {
        expect(upgradeRules(RULES_BLOCK_TEXT)).toEqual({ soul: RULES_BLOCK_TEXT, outcome: 'current' })
        const edited = OLD.replace('old rules', 'old rules, changed by the owner')
        expect(upgradeRules(edited)).toEqual({ soul: edited, outcome: 'edited' })
        expect(upgradeRules('Rules written by hand.')).toEqual({ soul: 'Rules written by hand.', outcome: 'unmarked' })
    })

    it("writes Chief's soul only when the block changed", async () => {
        const old = fakeOrg(OLD)
        expect(await bringChiefRulesUpToDate(old.org, 1)).toBe('updated')
        expect(old.writes).toEqual([{ soul: RULES_BLOCK_TEXT }])
        const current = fakeOrg(RULES_BLOCK_TEXT)
        expect(await bringChiefRulesUpToDate(current.org, 1)).toBe('current')
        expect(current.writes).toEqual([])
        expect(await bringChiefRulesUpToDate(fakeOrg(OLD, [{ id: 'n', name: 'Nora' }]).org, 1)).toBe('noChief')
    })
})

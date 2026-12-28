import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'

const OLD = '<!-- crew-cubed:rules v1 -->\nold rules\n<!-- /crew-cubed:rules -->'
vi.mock('../chief/rules-versions.json', async original => {
    const real = (await original<{ default: Record<string, string> }>()).default
    return { default: { ...real, 1: createHash('sha256').update('<!-- crew-cubed:rules v1 -->\nold rules\n<!-- /crew-cubed:rules -->').digest('hex') } }
})

const { bringChiefRulesUpToDate, upgradeRules, RULES_VERSION } = await import('./chief-rules')
const { RULES_BLOCK_TEXT } = await import('../chief/rules-block.generated')
const { BUTLER_RULES_BLOCK_TEXT, BUTLER_RULES_VERSION } = await import('../chief/butler-rules.generated')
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

    // What a sign-up installed with an old copy of the installer looks like (found live, 2026-12-22).
    it('replaces the text the sign-up installer wrote before the block existed, unless the owner changed it', async () => {
        const installed = readFileSync(new URL('./__fixtures__/chief-soul-2026-12-14.md', import.meta.url), 'utf8')
        expect(upgradeRules(installed)).toEqual({ soul: RULES_BLOCK_TEXT, outcome: 'updated' })
        expect(upgradeRules(installed.trim())).toEqual({ soul: RULES_BLOCK_TEXT, outcome: 'updated' })
        const changed = `${installed}\nAlways answer in French.`
        expect(upgradeRules(changed)).toEqual({ soul: changed, outcome: 'unmarked' })
        const live = fakeOrg(installed)
        expect(await bringChiefRulesUpToDate(live.org, 1)).toBe('updated')
        expect(live.writes).toEqual([{ soul: RULES_BLOCK_TEXT }])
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

    // docs/crew-cubed/crew-home-plan.md: Butler's block has its own marker and versions.
    it("keeps Butler's rules the same way, and never writes Chief's over them", async () => {
        const OLD_BUTLER = '<!-- crew-cubed:butler-rules v0 -->\nold butler rules\n<!-- /crew-cubed:butler-rules -->'
        expect(upgradeRules(BUTLER_RULES_BLOCK_TEXT)).toEqual({ soul: BUTLER_RULES_BLOCK_TEXT, outcome: 'current' })
        expect(BUTLER_RULES_BLOCK_TEXT).toContain(`<!-- crew-cubed:butler-rules v${BUTLER_RULES_VERSION} -->`)
        // One we never shipped reads as edited by its owner.
        expect(upgradeRules(OLD_BUTLER)).toEqual({ soul: OLD_BUTLER, outcome: 'edited' })
        const live = fakeOrg(BUTLER_RULES_BLOCK_TEXT, [{ id: 'butler', name: 'Butler' }])
        expect(await bringChiefRulesUpToDate(live.org, 1)).toBe('current')
        expect(live.writes).toEqual([])
    })
})

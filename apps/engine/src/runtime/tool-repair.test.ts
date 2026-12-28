import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { loopToolNameFor, repairNullToolInput } from './tool-repair.js'

// Stands for any tool schema with an optional field, which `.optional()` alone rejects a null for.
const schema = z.object({ path: z.string(), encoding: z.string().optional() })

describe('repairNullToolInput', () => {
    it('drops the explicit nulls a model sends for its omitted optional fields', () => {
        const input = JSON.stringify({ path: 'notes.md', encoding: null })
        expect(schema.safeParse(JSON.parse(input)).success).toBe(false)

        const repaired = repairNullToolInput(input)
        expect(repaired).not.toBeNull()
        expect(schema.safeParse(JSON.parse(repaired!)).success).toBe(true)
    })

    it('strips nulls nested in arrays of objects', () => {
        const repaired = repairNullToolInput(JSON.stringify({ secrets: [{ key: 'API_KEY', label: 'API key', help: null, docsUrl: null }], reason: null }))
        expect(JSON.parse(repaired!)).toEqual({ secrets: [{ key: 'API_KEY', label: 'API key' }] })
    })

    it('keeps every non-null value in place', () => {
        const repaired = repairNullToolInput(JSON.stringify({ questions: [{ question: 'Which domain?', options: null }, { question: 'Confirm?', options: ['Yes', 'No'] }] }))
        expect(JSON.parse(repaired!)).toEqual({ questions: [{ question: 'Which domain?' }, { question: 'Confirm?', options: ['Yes', 'No'] }] })
    })

    it('returns null when there is nothing to strip', () => {
        expect(repairNullToolInput(JSON.stringify({ path: 'notes.md' }))).toBeNull()
    })

    it('returns null when the input is not JSON', () => {
        expect(repairNullToolInput('not json')).toBeNull()
        expect(repairNullToolInput('')).toBeNull()
    })
})

describe('loopToolNameFor', () => {
    const tools = { github_pull_request_read: {}, a_b: {}, '__b': {}, a___b: {}, 'a_b__c': {} }

    // The CLI name as it was read before, kept to check the reading did not move.
    const connectorNameBefore = (name: string) => {
        const connector = /^mcp__(.+?)__(.+)$/.exec(name)
        return connector ? `${connector[1]}_${connector[2]}` : null
    }

    it('takes back the name Claude or Codex gave an MCP tool', () => {
        expect(loopToolNameFor('mcp__github__pull_request_read', tools)).toBe('github_pull_request_read')
        expect(loopToolNameFor('mcp__unknown__tool', tools)).toBeNull()
    })

    it('splits every short name where it split before', () => {
        const parts = ['mcp__', '_', '__', 'a', 'b', '\n']
        for (const a of parts) for (const b of parts) for (const c of parts) for (const d of parts) for (const e of parts) {
            const name = `${a}${b}${c}${d}${e}`
            const before = connectorNameBefore(name)
            expect(loopToolNameFor(name, tools), JSON.stringify(name)).toBe(before && before !== name && before in tools ? before : null)
        }
    })

    it('reads a long name in one pass', () => {
        const started = performance.now()
        loopToolNameFor(`mcp__${'_'.repeat(100_000)}\n`, tools)
        expect(performance.now() - started).toBeLessThan(250)
    })
})

import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '@/test/time-budget'

import { toVariableName } from './VaultAddOther'

describe('toVariableName', () => {
    it('turns what people type into a variable name', () => {
        expect(toVariableName(' stripe live key ')).toBe('STRIPE_LIVE_KEY')
        expect(toVariableName('notion-api.key')).toBe('NOTION_API_KEY')
        expect(toVariableName('__x__')).toBe('X')
    })

    it('reads a long run of separators in one pass', () => {
        expect(elapsedMs(() => toVariableName(`a${'_'.repeat(100_000)}b`))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => toVariableName(`a${'_ '.repeat(50_000)}b`))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

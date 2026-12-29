import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('ai', () => ({ generateText: vi.fn() }))

import { generateText } from 'ai'
import { LINEAR_BUDGET_MS } from '@/test/time-budget'
import { analyzeCompany } from './analyze'

const modelAnswers = (text: string) => vi.mocked(generateText).mockResolvedValue({ text } as Awaited<ReturnType<typeof generateText>>)

beforeEach(() => vi.stubEnv('OPENROUTER_API_KEY', 'sk-test'))
afterEach(() => vi.unstubAllEnvs())

describe('analyzeCompany', () => {
    it('reads the profile the model wrote among its words', async () => {
        modelAnswers('Here: { "name": "Acme", "industry": "sales", "description": "Sells anvils.", "offering": "Anvils", "audience": "Coyotes" } done')
        expect(await analyzeCompany('# Acme', 'acme.test')).toEqual({ name: 'Acme', industry: 'sales', description: 'Sells anvils.', offering: 'Anvils', audience: 'Coyotes' })
    })

    it('reads a long answer of open braces in one pass', async () => {
        modelAnswers('{'.repeat(100_000))
        const started = performance.now()
        expect(await analyzeCompany('# Acme', 'acme.test')).toBeNull()
        expect(performance.now() - started).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

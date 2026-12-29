import { generateText } from 'ai'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LINEAR_BUDGET_MS } from '@/test/time-budget'
import { rerankRelevant } from './rerank'

vi.mock('ai', () => ({ generateText: vi.fn() }))

const candidates = [
    { slug: 'stripe', name: 'Stripe', summary: 'Payments' },
    { slug: 'twilio', name: 'Twilio', summary: 'SMS' },
]

function modelReplies(text: string) {
    vi.mocked(generateText).mockResolvedValue({ text } as never)
}

describe('rerankRelevant', () => {
    beforeEach(() => vi.stubEnv('OPENROUTER_API_KEY', 'test-key'))
    afterEach(() => vi.unstubAllEnvs())

    it('keeps the known slugs of the first array the model writes', async () => {
        modelReplies('Here you go:\n```json\n["twilio", "nope", 3, "stripe"]\n```\nand ["stripe"]')
        expect(await rerankRelevant('send sms', candidates)).toEqual(['twilio', 'stripe'])
    })

    it('reads the first array only up to its first closing bracket', async () => {
        modelReplies('[["stripe"]]')
        expect(await rerankRelevant('pay', candidates)).toEqual([])
        modelReplies('] ["stripe"]')
        expect(await rerankRelevant('pay', candidates)).toEqual(['stripe'])
    })

    it('finds nothing in a reply without an array', async () => {
        modelReplies('None of them.')
        expect(await rerankRelevant('pay', candidates)).toEqual([])
        modelReplies('[]')
        expect(await rerankRelevant('pay', candidates)).toEqual([])
    })

    it('reads a long reply of opening brackets in one pass', async () => {
        modelReplies('['.repeat(100_000) + 'x')
        const started = performance.now()
        expect(await rerankRelevant('pay', candidates)).toEqual([])
        expect(performance.now() - started).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

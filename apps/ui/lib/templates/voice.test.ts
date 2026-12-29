import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs, elapsedWarmMs } from '@/test/time-budget'
import { clean, stripDashes } from './voice'

describe('stripDashes', () => {
    it('turns a dash and the spaces around it into a comma', () => {
        expect(stripDashes('Sends a digest — every morning – by email')).toBe('Sends a digest, every morning, by email')
        expect(stripDashes('a—b')).toBe('a, b')
        expect(stripDashes('no dash')).toBe('no dash')
    })

    it('reads a long run of spaces before a dash in one pass', () => {
        const value = 'a' + ' '.repeat(100_000) + 'x —'
        expect(elapsedWarmMs(() => stripDashes(value), () => stripDashes('a  b — c'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

describe('clean', () => {
    it('cuts over the cap at the last clause, without a trailing comma', () => {
        expect(clean('Reads the inbox — and answers', 40)).toBe('Reads the inbox, and answers')
        expect(clean('Reads every new lead, scores it, and books a call with the best ones', 40)).toBe('Reads every new lead, scores it')
    })

    it('reads a long run of spaces or punctuation in one pass', () => {
        for (const value of [' '.repeat(100_000) + 'x', 'a' + ' ,'.repeat(50_000) + 'x', 'a' + ' —'.repeat(50_000), 'a' + ' '.repeat(100_000) + 'x —']) {
            expect(elapsedMs(() => clean(value, 100_000))).toBeLessThan(LINEAR_BUDGET_MS)
        }
    })
})

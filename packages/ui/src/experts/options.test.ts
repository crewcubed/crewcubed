import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '../../../contracts/test/time-budget'
import { markdownToPlainText } from './options'

describe('markdownToPlainText', () => {
    it('reads a bio as plain text', () => {
        expect(markdownToPlainText('## About\n\nI build **agents** at [Acme](https://acme.test) ![me](a.png) and [](x).')).toBe('About I build agents at Acme me and .')
    })

    it('reads a long run of open brackets in one pass', () => {
        expect(elapsedMs(() => markdownToPlainText('['.repeat(100_000)))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

import { describe, expect, it } from 'vitest'

import { samplesOf } from '../test/samples'
import { LINEAR_BUDGET_MS, elapsedWarmMs } from '../test/time-budget'
import { parseServiceSetupResult } from './chat-hitl.js'

const resultOf = (line: string) => parseServiceSetupResult(`App setup result:\n- ${line}\n\nPlease continue.`)

describe('parseServiceSetupResult', () => {
    it('reads the app picked in place of another as the pattern did', () => {
        const insteadOf = /^(.*) \(instead of (.*)\)$/
        for (const label of samplesOf([' (instead of ', ')', '(', 'a', ' ', '\r', '\u2028', 'instead of'], 20_000, 8)) {
            const replaced = insteadOf.exec(label)
            const named = replaced ? { name: replaced[1], replaces: replaced[2] } : { name: label }
            expect(resultOf(`${label}: connected`), label).toEqual([{ ...named, outcome: 'connected' }])
            if (label) expect(resultOf(`${label}: not connected, do it on your computer in x.test`), label).toEqual([{ ...named, outcome: 'computer', site: 'x.test' }])
        }
    })

    it('reads a long line once', () => {
        const line = `${' (instead of '.repeat(8_000)}: connected`
        expect(elapsedWarmMs(() => resultOf(line), () => resultOf('Outlook (instead of Gmail): connected'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

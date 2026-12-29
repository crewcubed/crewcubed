import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '../test/time-budget'
import { EMAIL_SHAPE, looksLikeEmail } from './onboarding-intake.js'

describe('the shape of an address', () => {
    it('takes something, an @ and a domain with a dot', () => {
        expect(EMAIL_SHAPE.test('ada@acme.test')).toBe(true)
        expect(EMAIL_SHAPE.test('Ada.Lovelace+news@mail.acme.co.uk')).toBe(true)
    })

    it('refuses what is not one', () => {
        for (const value of ['', 'ada', 'ada@', '@acme.test', 'ada@acme', 'ada@@acme.test', 'ada @acme.test', 'ada@acme .test']) expect(EMAIL_SHAPE.test(value)).toBe(false)
    })

    it('takes a domain with a dot anywhere past its first character', () => {
        for (const value of ['ada@.acme.test', 'ada@a..b', 'ada@a.b.c', 'ada@...']) expect(EMAIL_SHAPE.test(value)).toBe(true)
        for (const value of ['ada@.a', 'ada@a.', 'ada@..']) expect(EMAIL_SHAPE.test(value)).toBe(false)
    })

    it('reads a long domain that is not one in one pass', () => {
        expect(elapsedMs(() => EMAIL_SHAPE.test('a@' + '.'.repeat(100_000) + ' '))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => EMAIL_SHAPE.test('a@' + 'a.'.repeat(50_000) + '@'))).toBeLessThan(LINEAR_BUDGET_MS)
    })

    it('trims nothing and folds no case, which each reader does itself', () => {
        expect(EMAIL_SHAPE.test(' ada@acme.test')).toBe(false)
        expect(EMAIL_SHAPE.test('ADA@ACME.TEST')).toBe(true)
        expect(looksLikeEmail('  ada@acme.test ')).toBe(true)
    })
})

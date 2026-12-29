import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '../test/time-budget'
import { coworkerAddressStatusOf, isAllowedLocalPart, localPartFromName, settledLocalPart, typedLocalPart } from './coworker-address.js'

describe('coworker address', () => {
    it('is proposed from the name', () => {
        expect(localPartFromName('Arthur (Read Only)')).toBe('arthur-read-only')
        expect(localPartFromName('Zoé')).toBe('zoe')
        expect(localPartFromName('🤖')).toBe('coworker')
    })

    it('keeps only what may be stored while it is typed', () => {
        expect(typedLocalPart('Arthur Sales')).toBe('arthur-sales')
        expect(typedLocalPart('..arthur')).toBe('arthur')
        expect(typedLocalPart('a..b--c')).toBe('a.b-c')
        expect(typedLocalPart('arthur.')).toBe('arthur.')
        expect(typedLocalPart('x'.repeat(80))).toHaveLength(63)
    })

    it('settles a long run of dots and dashes in one pass', () => {
        expect(elapsedMs(() => settledLocalPart('.-'.repeat(50_000) + 'a'))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(settledLocalPart('a.-b-.')).toBe('a.-b')
    })

    it('drops a trailing dot or dash once settled', () => {
        expect(settledLocalPart('arthur.-')).toBe('arthur')
    })

    it('refuses what the database refuses and the reserved names', () => {
        expect(isAllowedLocalPart('arthur-2')).toBe(true)
        expect(isAllowedLocalPart('a')).toBe(true)
        expect(isAllowedLocalPart('')).toBe(false)
        expect(isAllowedLocalPart('-arthur')).toBe(false)
        expect(isAllowedLocalPart('arthur.')).toBe(false)
        expect(isAllowedLocalPart('Arthur')).toBe(false)
        expect(isAllowedLocalPart('x'.repeat(64))).toBe(false)
        expect(isAllowedLocalPart('postmaster')).toBe(false)
        expect(isAllowedLocalPart('support')).toBe(false)
    })
})

describe('coworkerAddressStatusOf', () => {
    it('shows a free address as available, and a taken one with what else is free', () => {
        expect(coworkerAddressStatusOf({ available: true, suggestions: [] })).toEqual({ status: 'available' })
        expect(coworkerAddressStatusOf({ available: false, suggestions: ['arthur-2'] })).toEqual({ status: 'taken', suggestions: ['arthur-2'] })
    })

    it('says a check that did not answer failed, rather than taken', () => {
        expect(coworkerAddressStatusOf(null)).toEqual({ status: 'failed' })
    })
})

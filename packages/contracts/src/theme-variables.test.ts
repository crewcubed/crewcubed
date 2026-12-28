import { describe, expect, it } from 'vitest'

import { isThemeValue } from './theme-variables.js'

describe('isThemeValue for a length', () => {
    it('takes zero, or a number with a unit', () => {
        for (const value of ['0', '8px', '0.5rem', '.75em', '12rem']) expect(isThemeValue('radius', value)).toBe(true)
    })

    it('refuses a number without its digits after the dot, or without a unit', () => {
        for (const value of ['1.px', '.rem', '1..5rem', '12', 'px']) expect(isThemeValue('radius', value)).toBe(false)
    })
})

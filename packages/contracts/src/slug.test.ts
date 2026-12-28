import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '../test/time-budget'
import { memberHandlesOf } from './member-mentions.js'
import { remoteHandleFromName } from './remote-computer.js'
import { engineSlug, foldText, slugify, trimEndMatching } from './slug.js'

describe('foldText', () => {
    it('drops case and accents, and keeps what has no plain spelling', () => {
        expect(['Dévis', 'Œuvre', 'Straße', 'Ñandú', 'Crème brûlée'].map(foldText)).toEqual(['devis', 'œuvre', 'straße', 'nandu', 'creme brulee'])
    })

    it('spells compatibility characters plainly', () => {
        expect(['ﬁn', 'x²', 'ＡＢＣ'].map(foldText)).toEqual(['fin', 'x2', 'abc'])
    })

    it('drops the vowel signs of Arabic and Hebrew', () => {
        expect(foldText('مَرْحَبًا')).toBe('مرحبا')
        expect(foldText('שָׁלוֹם')).toBe('שלום')
    })

    it('keeps the vowel signs and the virama of an Indic script', () => {
        expect(foldText('नमस्ते')).toBe('नमस्ते')
    })
})

describe('slugify', () => {
    it('gives the handles the member mentions and the linked computers always had', () => {
        expect(slugify('  Élodie Martin-Dupré ', { maxLength: 32 })).toBe('elodie-martin-dupre')
        expect(remoteHandleFromName('MacBook Pro de Zoë')).toBe('macbook-pro-de-zoe')
        expect(memberHandlesOf([{ id: 'u1', name: 'Ñandú Pérez' }], []).get('u1')).toBe('nandu')
    })

    it('drops the dashes at both ends, and the one a cut leaves', () => {
        expect(slugify('--Hello, World!--')).toBe('hello-world')
        expect(slugify('ab cd', { maxLength: 3 })).toBe('ab')
        expect(engineSlug(' Weekly report! ')).toBe('weekly-report')
    })

    it('reads a long run of separators in one pass', () => {
        expect(elapsedMs(() => slugify('-'.repeat(100_000) + 'é'))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => engineSlug('-'.repeat(100_000) + 'é'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

describe('trimEndMatching', () => {
    it('drops the run of matching characters at the end only', () => {
        expect(trimEndMatching('https://acme.com///', /\//)).toBe('https://acme.com')
        expect(trimEndMatching('//a//', /\//)).toBe('//a')
        expect(trimEndMatching('///', /\//)).toBe('')
        expect(trimEndMatching('name.-.', /[.-]/)).toBe('name')
        expect(trimEndMatching('', /_/)).toBe('')
    })

    it('reads a long run that ends on another character in one pass', () => {
        expect(elapsedMs(() => trimEndMatching('/'.repeat(100_000) + 'x', /\//))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

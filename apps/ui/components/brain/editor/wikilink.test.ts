import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs, elapsedWarmMs } from '@/test/time-budget'

import { hideLinkPipes, showLinkPipes, typedWikilink, wikilinks } from './wikilink'

const SAMPLES = [
    'Sold to [[acme-corp]] and [[globex|Globex Inc]], see [[pricing#plans]].',
    '[[[a]]',
    '[[a[b]] and [[|x]] then [[y]]',
    '[[]] [[a\nb]] [[a]b]] [[c|d|e]]',
    '| [[slug|label]] | [[x\\|y]] |',
    '[[|a[[b]]',
    '[[a]]]',
    'no link [ [ ] ]',
]

describe('wikilinks', () => {
    it('finds the links the pattern found before', () => {
        const before = (text: string) => [...text.matchAll(/\[\[([^\]|\n]+)(?:\|([^\]\n]*))?\]\]/g)].map(match => [match.index, ...match])
        for (const text of SAMPLES) expect([...wikilinks(text)].map(match => [match.index, ...match])).toEqual(before(text))
    })

    it('sets aside the pipes of the links it found before, and gives them back', () => {
        const before = (markdown: string) => markdown.replace(/\[\[[^\]\n]*\]\]/g, link => link.replace(/\\?\|/g, pipe => (pipe === '|' ? '\uE000' : '\uE001')))
        for (const text of SAMPLES) {
            expect(hideLinkPipes(text)).toBe(before(text))
            expect(showLinkPipes(hideLinkPipes(text))).toBe(text)
        }
    })

    it('reads the link typed at the end of the text as before', () => {
        const before = (text: string) => {
            const match = /\[\[([^\]|\n]+)(?:\|([^\]\n]*))?\]\]$/.exec(text)
            return match ? { index: match.index, text: match[0], replaceWith: match[1], data: { label: match[2] } } : null
        }
        for (const text of [...SAMPLES, 'see [[acme', 'see [[acme]]', 'a ]] [[b|c]]', '[[|x]]', '[[a\n]]']) expect(typedWikilink(text)).toEqual(before(text))
    })

    it('reads long runs of brackets in one pass', () => {
        expect(elapsedMs(() => [...wikilinks('['.repeat(100_000) + 'x')])).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => [...wikilinks('[[a'.repeat(33_000))])).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => hideLinkPipes('['.repeat(100_000) + '\n'))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => typedWikilink('[[a'.repeat(33_000) + '\n]]'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

describe('hideLinkPipes on a page of unclosed links', () => {
    it('reads it in one pass', () => {
        expect(elapsedWarmMs(() => hideLinkPipes('[['.repeat(50_000)), () => hideLinkPipes('| [[a|b]] | [[c'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

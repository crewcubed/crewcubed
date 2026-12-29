import { describe, expect, it } from 'vitest'

import { samplesOf } from '../test/samples'
import { LINEAR_BUDGET_MS, elapsedMs } from '../test/time-budget'
import { markdownEmphasisAsText, markdownImagesAsAlt, markdownLinksAsLabels, plainQuoteOf } from './chat-quote.js'

describe('markdownLinksAsLabels', () => {
    it('keeps the label of each link and leaves the other brackets as written', () => {
        expect(markdownLinksAsLabels('See [the docs](https://docs.test) and [x] or [y] (z).')).toBe('See the docs and [x] or [y] (z).')
        expect(markdownLinksAsLabels('[[a](b)](c)')).toBe('[a](c)')
        expect(markdownLinksAsLabels('[a](b')).toBe('[a](b')
    })

    it('takes an empty label for a link only when asked', () => {
        expect(markdownLinksAsLabels('x[](y)z')).toBe('x[](y)z')
        expect(markdownLinksAsLabels('x[](y)z', { emptyLabels: true })).toBe('xz')
    })
})

describe('plainQuoteOf', () => {
    it('reads a bubble as the text a person sees', () => {
        expect(plainQuoteOf('## Plan\n- **Ship** the [fix](https://x.test)\n> `npm test`')).toBe('Plan\nShip the fix\nnpm test')
    })
})

// A bubble is the text a model wrote: it is read in one pass, whatever it holds.
describe('quote readers read long text in one pass', () => {
    const SIZE = 100_000
    const rep = (pattern: string, length: number) => pattern.repeat(Math.ceil(length / pattern.length)).slice(0, length)
    const cases: [string, () => unknown][] = [
        ['markdownLinksAsLabels on a run of open brackets', () => markdownLinksAsLabels(rep('[', SIZE))],
        ['markdownLinksAsLabels on links that never close', () => markdownLinksAsLabels(rep('[a](', SIZE))],
        ['markdownLinksAsLabels on brackets that never open an address', () => markdownLinksAsLabels(rep('[a]', SIZE))],
        ['plainQuoteOf on a run of open brackets', () => plainQuoteOf(rep('[', SIZE))],
        ['plainQuoteOf on images that never close', () => plainQuoteOf(rep('![](', 2 * SIZE))],
        ['plainQuoteOf on marks that never close', () => plainQuoteOf(rep('**a ', SIZE))],
    ]
    for (const [name, run] of cases) {
        it(name, () => {
            expect(elapsedMs(run)).toBeLessThan(LINEAR_BUDGET_MS)
        })
    }
})

// The patterns these readers replace, kept as the reference of what they return.
const IMAGE_PATTERN = /!\[([^\]]*)\]\([^)]*\)/g
const EMPHASIS_PATTERN = /(\*\*|__|~~)(\S(?:.*?\S)?)\1/g

describe('markdownImagesAsAlt', () => {
    it('reads an image as its alt text, as the pattern did', () => {
        expect(markdownImagesAsAlt('See ![a chart](https://x.test/c.png) here')).toBe('See a chart here')
        expect(markdownImagesAsAlt('![](x) ![b] (y) ![c](d')).toBe(' ![b] (y) ![c](d')
        for (const text of samplesOf(['!', '[', ']', '(', ')', 'a', ' ', '\n'], 4000, 24)) expect(markdownImagesAsAlt(text)).toBe(text.replace(IMAGE_PATTERN, '$1'))
    })

    it('reads a long line of unclosed images in one pass', () => {
        expect(elapsedMs(() => markdownImagesAsAlt('!['.repeat(50_000)))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => markdownImagesAsAlt('![a]('.repeat(20_000)))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

describe('markdownEmphasisAsText', () => {
    it('reads emphasis as its words, as the pattern did', () => {
        expect(markdownEmphasisAsText('a **bold** and ~~struck~~ word')).toBe('a bold and struck word')
        expect(markdownEmphasisAsText('**a** and **b**')).toBe('a** and **b')
        expect(markdownEmphasisAsText('** a** and __x__')).toBe('** a** and x')
        for (const text of samplesOf(['*', '_', '~', ' ', 'a', '\n'], 6000, 20)) expect(markdownEmphasisAsText(text)).toBe(text.replace(EMPHASIS_PATTERN, '$2'))
    })

    it('reads a long line of unclosed marks in one pass', () => {
        expect(elapsedMs(() => markdownEmphasisAsText('**a'.repeat(34_000)))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => markdownEmphasisAsText(`**${'a '.repeat(50_000)}`))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

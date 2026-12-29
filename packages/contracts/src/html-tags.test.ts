import { describe, expect, it } from 'vitest'

import { samplesOf } from '../test/samples'
import { LINEAR_BUDGET_MS, elapsedWarmMs } from '../test/time-budget'
import { elementBodies, outerElements } from './html-tags.js'

const ALPHABET = ['<h1', '</h1>', '<H1', '<h10', '<script', '</script>', 'type="application/ld+json"', '<nav', '</nav>', '<NAV', '<header', '</header>', '>', '<', 'x', ' ']
const SAMPLES = samplesOf(ALPHABET, 20_000, 12)

describe('elementBodies', () => {
    it('reads the bodies the pattern read', () => {
        const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/gi
        const jsonLd = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi
        const opens = (tag: { attributes: string }) => /type\s*=\s*["']?application\/ld\+json/i.test(tag.attributes)
        for (const html of SAMPLES) {
            expect([...elementBodies(html, 'h1', { wholeWord: true })], html).toEqual([...html.matchAll(h1)].map(match => match[1]))
            expect([...elementBodies(html, 'script', { wholeWord: true, opens })], html).toEqual([...html.matchAll(jsonLd)].map(match => match[1]))
        }
    })

    it('reads a long page once', () => {
        for (const html of ['<h1>'.repeat(20_000), '<h1'.repeat(30_000), '<script type="application/ld+json">'.repeat(3_000)]) {
            const bodies = () => [...elementBodies(html, 'h1', { wholeWord: true }), ...elementBodies(html, 'script', { wholeWord: true })]
            expect(elapsedWarmMs(bodies, () => [...elementBodies('<h1>Hi</h1>', 'h1', { wholeWord: true })])).toBeLessThan(LINEAR_BUDGET_MS)
        }
    })
})

describe('outerElements', () => {
    it('reads the elements the pattern read', () => {
        const regions = /<(nav|header)\b[\s\S]*?<\/\1>/gi
        for (const html of SAMPLES) expect([...outerElements(html, ['nav', 'header'])], html).toEqual([...html.matchAll(regions)].map(match => match[0]))
    })

    it('reads a long page once', () => {
        for (const html of ['<nav'.repeat(30_000), `${'<nav <header '.repeat(10_000)}</header>`]) {
            expect(elapsedWarmMs(() => [...outerElements(html, ['nav', 'header', 'footer'])], () => [...outerElements('<nav><a href="/">Home</a></nav>', ['nav', 'header', 'footer'])])).toBeLessThan(LINEAR_BUDGET_MS)
        }
    })
})

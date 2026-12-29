import { describe, expect, it } from 'vitest'

import { firstClosedTag, firstTagWith, htmlTags, textUntilClosing } from '@rerun/contracts'
import { injectDataClient } from '@/lib/published/data-client'
import { injectPreviewMeta } from '@/lib/published/meta'
import { htmlTitle } from '@/lib/published/title'
import { samplesOf } from '@/test/samples'
import { LINEAR_BUDGET_MS, elapsedWarmMs } from '@/test/time-budget'

const ALPHABET = ['<meta', '<head', '<header', '<HEAD', '<html', '<title', '</title>', '</TITLE>', '<link', '>', '<', 'x', ' ', '"', '\n', 'property="og:image"', "property='og:image'", 'rel="icon"', 'rel="shortcut icon"']
const SAMPLES = samplesOf(ALPHABET, 20_000, 14)
const span = (match: RegExpExecArray | null) => (match ? [match.index, match.index + match[0].length] : null)
const tagSpan = (tag: { start: number; end: number } | null) => (tag ? [tag.start, tag.end] : null)

// The patterns these readers replace, kept as the reference of what they find.
describe('html tags read as the patterns read them', () => {
    it('finds an attribute in an opening tag, closed or not', () => {
        for (const html of SAMPLES) {
            expect(firstTagWith(html, 'meta', /property=["']og:image["']/i, { closed: false }) !== null, html).toBe(/<meta[^>]+property=["']og:image["']/i.test(html))
            expect(tagSpan(firstTagWith(html, 'link', /rel=["'](?:shortcut )?icon["']/i)), html).toEqual(span(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*>/i.exec(html)))
        }
    })

    it('finds the first closed opening, with or without a word boundary', () => {
        for (const html of SAMPLES) {
            expect(tagSpan(firstClosedTag(html, 'head')), html).toEqual(span(/<head[^>]*>/i.exec(html)))
            expect(tagSpan(firstClosedTag(html, 'head', { wholeWord: true })), html).toEqual(span(/<head\b[^>]*>/i.exec(html)))
        }
    })

    it('reads the text up to the closing tag', () => {
        for (const html of SAMPLES) {
            const opening = firstClosedTag(html, 'title')
            expect(opening && (textUntilClosing(html, opening, 'title')?.text ?? null), html).toEqual(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? null)
        }
    })

    it('reads an opening met inside a tag as part of it', () => {
        expect([...htmlTags('<meta a <meta b> <meta c>', 'meta')].map(tag => tag.attributes)).toEqual([' a <meta b', ' c'])
        expect([...htmlTags('<meta a', 'meta')]).toEqual([{ start: 0, attributes: ' a', end: 7, closed: false }])
    })
})

describe('a published page is read in one pass', () => {
    const meta = { title: 't', description: 'd', image: 'i', url: 'u' }
    const page = '<html><head><title>Plan</title></head><body>Hi</body></html>'
    const cases: [string, () => unknown, () => unknown][] = [
        ['unclosed meta tags', () => injectPreviewMeta('<meta x'.repeat(15_000), meta), () => injectPreviewMeta(page, meta)],
        ['unclosed head tags', () => injectPreviewMeta('<head x'.repeat(15_000), meta), () => injectPreviewMeta(page, meta)],
        ['unclosed head and html tags', () => injectDataClient('<head <html '.repeat(10_000)), () => injectDataClient(page)],
        ['titles that never close', () => htmlTitle('<title>'.repeat(15_000)), () => htmlTitle(page)],
    ]
    for (const [name, run, warm] of cases) {
        it(name, () => {
            expect(elapsedWarmMs(run, warm)).toBeLessThan(LINEAR_BUDGET_MS)
        })
    }
})

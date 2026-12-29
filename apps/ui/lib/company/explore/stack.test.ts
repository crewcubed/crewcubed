import { describe, expect, it } from 'vitest'

import { samplesOf } from '@/test/samples'
import { LINEAR_BUDGET_MS, elapsedWarmMs } from '@/test/time-budget'

import { detectTechnologies, readPageMeta } from './stack'

// The patterns it replaces, kept as the reference of what it reads.
function readPageMetaBefore(html: string, baseUrl: string) {
    const meta = (key: string) => html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]*>`, 'i'))?.[0]?.match(/content=["']([^"']*)["']/i)?.[1]?.trim() || null
    const absolute = (href: string | null | undefined) => (href && URL.canParse(href, baseUrl) ? new URL(href, baseUrl).toString() : null)
    const iconHref = html.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*>/i)?.[0]?.match(/href=["']([^"']+)["']/i)?.[1]
    return {
        title: html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() || null,
        description: meta('description') ?? meta('og:description'),
        siteName: meta('og:site_name') ?? meta('application-name'),
        ogImage: absolute(meta('og:image')),
        themeColor: meta('theme-color'),
        favicon: absolute(iconHref ?? '/favicon.ico'),
        lang: html.match(/<html[^>]+lang=["']([^"']+)["']/i)?.[1] ?? null,
    }
}

describe('readPageMeta', () => {
    const base = 'https://acme.test'

    it('reads what the patterns read', () => {
        const alphabet = ['<meta', '<link', '<title', '</title>', '<html', '>', '<', ' ', 'x', '"', "'", 'name="description"', 'property="og:image"', 'content="a"', "content='b'", 'rel="icon"', 'href="/i.png"', 'lang="fr"', "lang='en'", 'lang=', '\n']
        for (const html of samplesOf(alphabet, 20_000, 12)) expect(readPageMeta(html, base), html).toEqual(readPageMetaBefore(html, base))
    })

    it('reads a home page', () => {
        const html = '<html lang="fr"><head><title> Acme </title><meta name="description" content="Tools"><link rel="shortcut icon" href="/f.png"></head></html>'
        expect(readPageMeta(html, base)).toMatchObject({ title: 'Acme', description: 'Tools', favicon: 'https://acme.test/f.png', lang: 'fr' })
    })

    const page = '<html lang="fr"><head><title>Acme</title><link rel="icon" href="/f.png"></head></html>'
    for (const html of ['<link a rel="icon" a'.repeat(5_000), '<meta a name="description" a'.repeat(4_000), '<html a lang="fr" a'.repeat(5_000), '<title>'.repeat(14_000), '<html a'.repeat(14_000)]) {
        it(`reads ${JSON.stringify(html.slice(0, 30))}… in one pass`, () => {
            expect(elapsedWarmMs(() => readPageMeta(html, base), () => readPageMeta(page, base))).toBeLessThan(LINEAR_BUDGET_MS)
        })
    }
})

describe('detectTechnologies on the Meta Pixel', () => {
    const findsPixel = (html: string) => detectTechnologies(html, new Headers()).some(technology => technology.name === 'Meta Pixel')

    it('finds the pixel the pattern found', () => {
        const pattern = /connect\.facebook\.net\/[^"']*fbevents|fbq\(/
        for (const html of samplesOf(['connect.facebook.net/', 'fbevents', 'fbq(', 'fbq', '"', "'", '/', 'x', ' '], 20_000, 8)) expect(findsPixel(html), html).toBe(pattern.test(html))
    })

    it('reads a long page once', () => {
        expect(elapsedWarmMs(() => findsPixel('connect.facebook.net/'.repeat(5_000)), () => findsPixel('<script src="https://connect.facebook.net/en_US/fbevents.js"></script>'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

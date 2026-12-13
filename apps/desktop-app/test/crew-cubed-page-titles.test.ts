// [CREW-CUBED] The shell pages carry the app's name in their title from the first paint.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { brandPageTitles } from '../crew-cubed-vite-plugins'

const RENDERER = join(import.meta.dirname, '../src/renderer')
const transform = (html: string, name: string) => {
    const hook = brandPageTitles(name).transformIndexHtml as (html: string) => string
    return hook(html)
}

describe('page titles', () => {
    it('renames every Rerun-titled shell page', () => {
        const pages = readdirSync(RENDERER).filter(file => file.endsWith('.html'))
        expect(pages.length).toBeGreaterThan(4)
        for (const page of pages) {
            const html = transform(readFileSync(join(RENDERER, page), 'utf8'), 'Crew Cubed')
            expect(html).not.toMatch(/<title>[^<]*Rerun[^<]*<\/title>/)
        }
        expect(transform(readFileSync(join(RENDERER, 'offline.html'), 'utf8'), 'Crew Cubed')).toContain('<title>Crew Cubed</title>')
    })

    it('escapes an organization name', () => {
        expect(transform('<title>Rerun</title>', 'A & <B>')).toBe('<title>A &amp; &lt;B></title>')
    })
})

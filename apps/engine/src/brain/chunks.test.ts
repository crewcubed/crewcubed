import { describe, expect, it } from 'vitest'
import { BRAIN_SLUG_RE } from '@rerun/contracts'
import { samplesOf } from '../../../../packages/contracts/test/samples.js'
import { LINEAR_BUDGET_MS, elapsedMs, elapsedWarmMs } from '../../../../packages/contracts/test/time-budget.js'
import { chunkPage, MAX_CHUNK_CHARS, MIN_CHUNK_CHARS, pageSections } from './chunks.js'
import { parseLinks } from './links.js'

const para = (word: string, chars: number) => `${word} `.repeat(Math.ceil(chars / (word.length + 1))).trim()

describe('chunkPage', () => {
    it('cuts on ## and ### headings and names the text before the first one Overview', () => {
        const content = [para('intro', 300), '## Pricing', para('price', 300), '### Discounts', para('discount', 300)].join('\n')
        const chunks = chunkPage({ title: 'Offering', type: 'offering', content })
        expect(chunks.map(c => c.heading)).toEqual(['Overview', 'Pricing', 'Discounts'])
        expect(chunks.map(c => c.ordinal)).toEqual([0, 1, 2])
    })

    it('prefixes the embedded text with the page title, type and heading', () => {
        const [chunk] = chunkPage({ title: 'Offering', type: 'offering', content: `## Pricing\n${para('price', 300)}` })
        expect(chunk.text.startsWith('Offering (offering) > Pricing\n\n')).toBe(true)
        expect(chunk.content.startsWith('price')).toBe(true)
        expect(chunk.textHash).toMatch(/^[0-9a-f]{32}$/)
    })

    it('folds a short section into the next one under both headings', () => {
        const content = ['## Plans', 'Two plans.', '## Pricing', para('price', 300)].join('\n')
        const chunks = chunkPage({ title: 'Offering', type: 'offering', content })
        expect(chunks).toHaveLength(1)
        expect(chunks[0].heading).toBe('Plans / Pricing')
        expect(chunks[0].content).toContain('Two plans.')
    })

    it('folds a short last section into the one before it', () => {
        const content = ['## Pricing', para('price', 300), '## Contact', 'Write to us.'].join('\n')
        const chunks = chunkPage({ title: 'Offering', type: 'offering', content })
        expect(chunks.map(c => c.heading)).toEqual(['Pricing / Contact'])
    })

    it('keeps a page made of one short section', () => {
        const chunks = chunkPage({ title: 'Voice', type: 'voice', content: 'Friendly, direct.' })
        expect(chunks).toHaveLength(1)
        expect(chunks[0].content.length).toBeLessThan(MIN_CHUNK_CHARS)
    })

    it('splits a long section by paragraphs, then a single huge paragraph on its own', () => {
        const paragraphs = Array.from({ length: 6 }, (_, i) => para(`p${i}`, 500)).join('\n\n')
        const huge = 'x'.repeat(MAX_CHUNK_CHARS * 2 + 10)
        const chunks = chunkPage({ title: 'Team', type: 'team', content: `## People\n${paragraphs}\n\n${huge}` })
        expect(chunks.length).toBeGreaterThan(3)
        for (const chunk of chunks) expect(chunk.content.length).toBeLessThanOrEqual(MAX_CHUNK_CHARS)
        expect(chunks.every(c => c.heading === 'People')).toBe(true)
    })

    it('gives an empty page one chunk carrying its title, so a search finds it', () => {
        const chunks = chunkPage({ title: 'Wk 50 Marketing brief:', type: 'note', content: '   ' })
        expect(chunks).toHaveLength(1)
        expect(chunks[0]).toMatchObject({ heading: 'Overview', ordinal: 0, content: '', text: 'Wk 50 Marketing brief: (note) > Overview\n\n' })
    })

    it('drops the title-only chunk once the page has a body', () => {
        const chunks = chunkPage({ title: 'Wk 50 Marketing brief:', type: 'note', content: para('angle', 300) })
        expect(chunks).toHaveLength(1)
        expect(chunks[0].content.startsWith('angle')).toBe(true)
    })
})

describe('parseLinks', () => {
    it('reads plain, labelled and heading links, deduplicated and without the page itself', () => {
        const content = 'See [[acme-corp]], [[Pricing|our prices]], [[team#founders]], [[acme-corp]] and [[offering]].'
        expect(parseLinks(content, 'offering')).toEqual(['acme-corp', 'pricing', 'team'])
    })

    it('ignores bracketed prose that is not a slug', () => {
        expect(parseLinks('[[not a slug]] [[ok-one]]')).toEqual(['ok-one'])
    })

    it('leaves the brackets of a mermaid diagram and of inline code alone', () => {
        const page = ['Flow of [[onboarding]]:', '', '```mermaid', 'flowchart LR', '    A[[kickoff]] --> B[[delivery]]', '```', '', 'Type `[[slug]]` to link [[pricing]].'].join('\n')
        expect(parseLinks(page)).toEqual(['onboarding', 'pricing'])
    })

    it('treats an unclosed fence as code to the end of the page', () => {
        expect(parseLinks('[[before]]\n~~~\n[[inside]]')).toEqual(['before'])
    })
})

// Every short line made of hashes, spaces, line breaks and words.
function* shortLines(parts: string[]): Generator<string> {
    for (const a of parts) for (const b of parts) for (const c of parts) for (const d of parts) for (const e of parts) yield `${a}${b}${c}${d}${e}`
}

describe('pageSections', () => {
    // The headings as they were read before, kept to check the reading did not move.
    function pageSectionsBefore(content: string) {
        const out: { heading: string; body: string }[] = []
        let current = { heading: 'Overview', body: '' }
        for (const line of content.split('\n')) {
            const match = /^#{2,3}\s+(.+?)\s*#*\s*$/.exec(line)
            if (match) {
                out.push(current)
                current = { heading: match[1], body: '' }
            } else {
                current.body += `${line}\n`
            }
        }
        out.push(current)
        return out.map(s => ({ heading: s.heading, body: s.body.trim() })).filter(s => s.body.length > 0)
    }

    it('names a section by its heading, closing hashes left out', () => {
        expect(pageSections('## Pricing ##\nOne price.\n### Discounts\nNone.')).toEqual([
            { heading: 'Pricing', body: 'One price.' },
            { heading: 'Discounts', body: 'None.' },
        ])
    })

    it('reads every short line as before', () => {
        for (const line of shortLines(['#', ' ', '\t', '\r', 'a', '\u2028', '##'])) {
            const content = `${line}\nbody`
            expect(pageSections(content), JSON.stringify(line)).toEqual(pageSectionsBefore(content))
        }
    })

    it('reads a long heading line in one pass', () => {
        expect(elapsedMs(() => pageSections(`## a${' '.repeat(100_000)}\rb`))).toBeLessThan(250)
        expect(elapsedMs(() => pageSections(`## a${'#'.repeat(100_000)}\rb`))).toBeLessThan(250)
    })
})

describe('parseLinks on any text', () => {
    // The links as they were read before, kept to check the reading did not move.
    function parseLinksBefore(content: string, self?: string): string[] {
        const found = new Set<string>()
        const code = /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[^\n]*$|(?![\s\S]))|`[^`\n]+`/gm
        for (const match of content.replace(code, '').matchAll(/\[\[([^\]|#\n]+)(?:#[^\]|\n]*)?(?:\|[^\]\n]*)?\]\]/g)) {
            const target = match[1].trim().toLowerCase()
            if (target !== self && BRAIN_SLUG_RE.test(target)) found.add(target)
        }
        return [...found]
    }

    it('reads every short mix of brackets and fences as before', () => {
        for (const text of shortLines(['[[', ']]', 'ab', '|', '#', '\n', '```', '`', '~~~', ' '])) expect(parseLinks(text), JSON.stringify(text)).toEqual(parseLinksBefore(text))
    })

    it('finds the links the pattern found in any mix of brackets', () => {
        const before = (text: string) => [...text.matchAll(/(?<!\[)\[\[([^\]|#\n]+)(?:#[^\]|\n]*)?(?:\|[^\]\n]*)?\]\]/g)].map(match => match[1].trim().toLowerCase()).filter(target => BRAIN_SLUG_RE.test(target))
        for (const text of samplesOf(['[', '[', ']', ']', '|', '#', '\n', 'a', 'b', ' '], 20_000, 16)) {
            expect(parseLinks(text), JSON.stringify(text)).toEqual([...new Set(before(text))])
        }
    })

    it('reads a long run of brackets, backticks or unclosed links in one pass', () => {
        for (const text of [`${'['.repeat(100_000)}x`, '`'.repeat(100_000), '~'.repeat(100_000), '[[a'.repeat(35_000), '[[a#'.repeat(25_000), '[[a|b'.repeat(20_000), '[[a#b|c'.repeat(15_000)]) {
            expect(elapsedWarmMs(() => parseLinks(text), () => parseLinks('See [[pricing]] and [[team|the team]].'))).toBeLessThan(LINEAR_BUDGET_MS)
        }
    })
})

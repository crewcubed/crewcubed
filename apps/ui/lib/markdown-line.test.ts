import { describe, expect, it } from 'vitest'

import { samplesOf } from '@/test/samples'
import { LINEAR_BUDGET_MS, elapsedMs, elapsedWarmMs } from '@/test/time-budget'
import { atxHeading, replaceEmphasis, replaceMarkdownLinks } from './markdown-line'

const SIZE = 100_000
const rep = (pattern: string, length: number) => pattern.repeat(Math.ceil(length / pattern.length)).slice(0, length)

// The patterns these functions replaced, kept as the reference of what they return.
const HEADING = /^#{1,6}\s+(.+?)\s*#*$/
const HEADING_SPACED = /^(#{1,6})\s+(.+?)\s*#*\s*$/
const LINK = /!?\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g

describe('atxHeading', () => {
    const lines = ['# Title', '## Leads of the week ##', '### a #', '#### a # #', '# a #  ', '#  ', '# ', '#\t\t', '# ###', '####### seven', '#no space', '# a\rb', '# a \r', '#  \r', '# \u2028 ', '## **Bold** heading', '###### six', 'text # not', '#\u00a0a']

    it('reads a heading as the pattern it replaced', () => {
        for (const line of lines) {
            const before = HEADING.exec(line)
            expect(atxHeading(line)?.text ?? null, line).toBe(before ? before[1] : null)
            const spaced = HEADING_SPACED.exec(line)
            const heading = atxHeading(line, { spacesAfterHashes: true })
            expect(heading && [heading.level, heading.text], line).toEqual(spaced ? [spaced[1].length, spaced[2]] : null)
        }
    })

    it('reads a long heading in one pass', () => {
        for (const line of ['# a' + rep(' ', SIZE) + '\rb', '#' + rep(' ', SIZE) + '\r', '# a' + rep(' #', SIZE) + '\rb', '# ' + rep('#', SIZE) + ' x']) {
            expect(elapsedMs(() => atxHeading(line))).toBeLessThan(LINEAR_BUDGET_MS)
            expect(elapsedMs(() => atxHeading(line, { spacesAfterHashes: true }))).toBeLessThan(LINEAR_BUDGET_MS)
        }
    })
})

describe('replaceMarkdownLinks', () => {
    const render = (label: string, url: string) => `<${url}|${label}>`
    const lines = [
        'see [the deck](https://acme.test/deck) and ![logo](http://acme.test/l.png)',
        '[a [b](https://x.test)',
        '[](https://x.test)',
        '[a](https://)',
        '[a](ftp://x.test)',
        '[a](https://x.test',
        '[a](https://x y)',
        '!![a](https://x.test)!',
        '[a](https://x.test)[b](https://y.test)',
        '[a](https://x[b](https://y.test)',
        '[a] (https://x.test)',
        ']] [[a]](https://x.test))',
        'no link here',
        '[a](https://x.test)![b](https://y.test)',
    ]

    it('replaces every link as the pattern it replaced', () => {
        for (const line of lines) expect(replaceMarkdownLinks(line, render), line).toBe(line.replace(LINK, (_whole, label: string, url: string) => render(label, url)))
    })

    it('reads a long line of unclosed links in one pass', () => {
        for (const line of [rep('[', SIZE) + 'x', rep('[a](https://', SIZE), rep('[a]', SIZE) + '(https://x', rep('![', SIZE) + ']']) {
            expect(elapsedMs(() => replaceMarkdownLinks(line, render))).toBeLessThan(LINEAR_BUDGET_MS)
        }
    })
})

describe('replaceEmphasis', () => {
    // The patterns it replaces, kept as the reference of what it returns.
    const boldBefore = (line: string) => line.replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '[$2]')
    const strikeBefore = (line: string) => line.replace(/~~(?=\S)(.+?)(?<=\S)~~/g, '[$1]')

    it('finds the spans the patterns found', () => {
        for (const line of samplesOf(['*', '*', '_', '_', '~', 'a', ' ', '\r', '\u2028', 'b'], 20_000, 14)) {
            expect(replaceEmphasis(line, ['**', '__'], text => `[${text}]`), line).toBe(boldBefore(line))
            expect(replaceEmphasis(line, ['~~'], text => `[${text}]`), line).toBe(strikeBefore(line))
        }
        expect(replaceEmphasis('**a **b** and __c__', ['**', '__'], text => `<${text}>`)).toBe('<a **b> and <c>')
    })

    it('reads a long line of openings that never close in one pass', () => {
        for (const line of ['**a '.repeat(50_000), '** '.repeat(50_000), `${'**a'.repeat(30_000)}\r**`]) {
            expect(elapsedWarmMs(() => replaceEmphasis(line, ['**', '__'], text => text), () => replaceEmphasis('**Hi** there', ['**', '__'], text => text))).toBeLessThan(LINEAR_BUDGET_MS)
        }
    })
})

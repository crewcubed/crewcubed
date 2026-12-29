import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '@/test/time-budget'

import { proseBlocks } from './Prose'

describe('proposal prose', () => {
    it('keeps a fenced diagram whole between its lines', () => {
        const markdown = ['## Flow', '- A step', '```mermaid', 'flowchart LR', '    A --> B', '```', 'After.'].join('\n')
        expect(proseBlocks(markdown)).toEqual([
            { kind: 'heading', text: 'Flow' },
            { kind: 'bullet', text: 'A step' },
            { kind: 'fence', language: 'mermaid', text: 'flowchart LR\n    A --> B' },
            { kind: 'text', text: 'After.' },
        ])
    })

    it('reads a table as one block of cells, without its delimiter row', () => {
        const markdown = ['Plans:', '| Plan | Price |', '|---|:---:|', '| Starter | [[starter]] |', '| Either | a \\| b |', 'After.'].join('\n')
        expect(proseBlocks(markdown)).toEqual([
            { kind: 'text', text: 'Plans:' },
            {
                kind: 'table',
                rows: [
                    ['Plan', 'Price'],
                    ['Starter', '[[starter]]'],
                    ['Either', 'a | b'],
                ],
                aligns: ['start', 'center'],
            },
            { kind: 'text', text: 'After.' },
        ])
    })

    it('reads a short delimiter row and keeps a labelled link in one cell', () => {
        expect(proseBlocks(['| Plan | Page |', '|-|:-:|', '| Starter | [[starter|Starter plan]] |'].join('\n'))).toEqual([
            {
                kind: 'table',
                rows: [
                    ['Plan', 'Page'],
                    ['Starter', '[[starter|Starter plan]]'],
                ],
                aligns: ['start', 'center'],
            },
        ])
    })

    it('leaves a line with a pipe but no delimiter row as text', () => {
        expect(proseBlocks('| not a table |')).toEqual([{ kind: 'text', text: '| not a table |' }])
    })

    it('reads an unclosed fence to the end, and a bare fence as code', () => {
        expect(proseBlocks('```\nplain\n- not a bullet')).toEqual([{ kind: 'fence', language: '', text: 'plain\n- not a bullet' }])
    })

    it('reads headings, bullets and delimiter rows as before', () => {
        const before = (line: string) => {
            const heading = /^#{1,6}\s+(.*)$/.exec(line)
            if (heading) return { kind: 'heading', text: heading[1] }
            const bullet = /^\s*-\s+(.*)$/.exec(line)
            if (bullet) return { kind: 'bullet', text: bullet[1] }
            return { kind: 'text', text: line }
        }
        const lines = ['# A', '###### Six', '####### Seven', '#NoSpace', '#   ', '  - item', '-item', '- a\rb', '# a\u2028b', '#\u2028b', ' -\t x ', '-- not']
        for (const line of lines) expect(proseBlocks(line)).toEqual([before(line)])

        const isDelimiterBefore = (row: string) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(row)
        const rows = ['---', '|---|', ' | :-: | --: |', '|---||', '| |---|', '- -', '|', '---|---', ':---:']
        for (const row of rows) expect(proseBlocks(`| a |\n${row}`)[0].kind === 'table').toBe(isDelimiterBefore(row))
    })

    it('reads a long line of spaces in one pass', () => {
        expect(elapsedMs(() => proseBlocks(`| a |\n|${' '.repeat(100_000)}x`))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => proseBlocks(`#${' '.repeat(100_000)}a\u2028b`))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => proseBlocks(`-${' '.repeat(100_000)}a\u2028b`))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => proseBlocks(`| ${'[['.repeat(50_000)} |\n|---|`))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '../test/time-budget'
import { sectionsOf } from './brain-proposal-sections.js'

describe('sectionsOf', () => {
    it('splits on ## and deeper, skips the title and the blank bullets', () => {
        expect(sectionsOf('# Title\nIntro\n##   Goals  \n- ship\n -  \n\n### Notes\n-')).toEqual([
            { heading: null, body: 'Intro' },
            { heading: 'Goals', body: '- ship' },
            { heading: 'Notes', body: '' },
        ])
    })

    it('reads a heading line that holds another line break as text', () => {
        expect(sectionsOf('## a\rb')).toEqual([{ heading: null, body: '## a\rb' }])
        expect(sectionsOf('##  \r Goals')).toEqual([{ heading: 'Goals', body: '' }])
    })
})

// A page is written by a coworker: it is read in one pass, whatever it holds.
describe('section reader on the text that hurts it most', () => {
    const blanks = ' '.repeat(100_000)
    it('reads a heading made of blanks in one pass', () => {
        expect(elapsedMs(() => sectionsOf('## ' + blanks + 'x\r'))).toBeLessThan(LINEAR_BUDGET_MS)
    })

    it('reads a line made of blanks in one pass', () => {
        expect(elapsedMs(() => sectionsOf(blanks + 'x'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

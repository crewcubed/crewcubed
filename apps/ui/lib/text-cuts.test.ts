import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '@/test/time-budget'
import { cutLastLineAt, jsonObjectInReply, replaceSpacedSeparator } from './text-cuts'

const SIZE = 100_000
const rep = (pattern: string, length: number) => pattern.repeat(Math.ceil(length / pattern.length)).slice(0, length)

describe('replaceSpacedSeparator', () => {
    const texts = ['a — b', 'a—b', ' — a', 'a — ', '—', 'a — — b', 'a —\n— b', 'a  \t—\n b – c', 'no dash', '', '  ', 'a –b— c']

    it('replaces each separator and its spaces as `/\\s*—\\s*/g` did', () => {
        for (const text of texts) {
            expect(replaceSpacedSeparator(text, '\u2014', ', '), text).toBe(text.replace(/\s*\u2014\s*/g, ', '))
            expect(replaceSpacedSeparator(text, /[—–]/, ', '), text).toBe(text.replace(/\s*[—–]\s*/g, ', '))
        }
    })

    it('reads a long run of spaces in one pass', () => {
        expect(elapsedMs(() => replaceSpacedSeparator(rep(' ', SIZE) + 'x', /[—–]/, ', '))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => replaceSpacedSeparator(rep(' —', SIZE), '\u2014', ', '))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

describe('cutLastLineAt', () => {
    const texts = ['acme.com/path', 'acme.com', 'a/b/c', '/x', 'a/b\nc', 'a/b\nc/d', 'a\r/b', 'a?q#f', 'a#f/g', '', 'a\u2028b/c']

    it('cuts as `/[marks].*$/` did', () => {
        for (const text of texts) {
            expect(cutLastLineAt(text, /\//), text).toBe(text.replace(/\/.*$/, ''))
            expect(cutLastLineAt(text, /[/?#]/), text).toBe(text.replace(/[/?#].*$/, ''))
        }
    })

    it('reads a long run of marks in one pass', () => {
        expect(elapsedMs(() => cutLastLineAt(rep('/', SIZE) + '\n', /\//))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => cutLastLineAt(rep('?#/', SIZE) + '\nx', /[/?#]/))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

describe('jsonObjectInReply', () => {
    it('reads the object a model wrote among its words', () => {
        expect(jsonObjectInReply('Sure:\n```json\n{"cron": "0 8 * * 1-5", "label": "Weekdays at 8"}\n```')).toEqual({ cron: '0 8 * * 1-5', label: 'Weekdays at 8' })
        expect(jsonObjectInReply('{"a": {"b": 1}} trailing')).toEqual({ a: { b: 1 } })
    })

    it('finds nothing without a whole object', () => {
        for (const text of ['no json', '} {', '{ not json }', '{"a": 1} and {"b": 2}', '']) expect(jsonObjectInReply(text), text).toBeNull()
    })

    it('reads a long run of braces in one pass', () => {
        expect(elapsedMs(() => jsonObjectInReply(rep('{', SIZE) + 'x'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

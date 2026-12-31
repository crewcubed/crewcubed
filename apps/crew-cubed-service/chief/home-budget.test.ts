import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { money, monthSummary, parseCsv, reportHtml, toCents } from './skills/home-budget/budget.mjs'

const skill = readFileSync(new URL('./skills/home-budget/SKILL.md', import.meta.url), 'utf8')
const CATEGORIES = [
    { id: 'g', name: 'Groceries' },
    { id: 'u', name: 'Utilities' },
    { id: 'pay', name: 'Income', is_income: true },
]

describe('the household budget book', () => {
    it('reads amounts as cents and writes them back with two decimals', () => {
        expect([toCents('-54.20'), toCents('1,200'), toCents('$3.5'), toCents(0.29)]).toEqual([-5420, 120000, 350, 29])
        expect([money(-35394), money(5), money(0)]).toEqual(['-353.94', '0.05', '0.00'])
        expect(() => toCents('a lot')).toThrow('not an amount')
    })

    it('reads a statement with quoted commas, blank lines and Windows line ends', () => {
        expect(parseCsv('Date,Amount,Payee,Category\r\n2026-12-03,-45.00,"Corner Grocer, Main St",Groceries\r\n\r\n2026-12-05,-120,"Pet ""Clinic""",\n')).toEqual([
            { date: '2026-12-03', amount: '-45.00', payee: 'Corner Grocer, Main St', category: 'Groceries' },
            { date: '2026-12-05', amount: '-120', payee: 'Pet "Clinic"', category: '' },
        ])
        expect(parseCsv('')).toEqual([])
    })

    it('adds a month up itself: money in, money out by category, what is not sorted, and never a transfer or what an account opened with', () => {
        const summary = monthSummary(
            '2026-12',
            [
                { amount: 320000, category: 'pay' },
                { amount: -8215, category: 'g' },
                { amount: -4500, category: 'g' },
                { amount: -6140, category: 'u' },
                { amount: -12000, category: null },
                { amount: -50000, category: null, transfer_id: 'to-savings' },
                { amount: 240000, category: null, starting_balance_flag: true },
            ],
            CATEGORIES,
            { Groceries: 60000, Fun: 15000 },
        )
        expect(summary).toEqual({
            month: '2026-12',
            income: 320000,
            totalSpent: 30855,
            left: 289145,
            lines: [
                { category: 'Groceries', spent: 12715, budget: 60000 },
                { category: 'Utilities', spent: 6140, budget: null },
                { category: 'Fun', spent: 0, budget: 15000 },
                { category: 'Not sorted yet', spent: 12000, budget: null },
            ],
        })
    })

    it('draws a page that runs no script and cannot be broken by a name', () => {
        const page = reportHtml(monthSummary('2026-12', [{ amount: -100, category: 'g' }], [{ id: 'g', name: '<b>Groceries</b>' }], { '<b>Groceries</b>': 50 }), [{ name: 'Checking & Co', balance: 240000 }])
        expect(page).not.toMatch(/<script|<b>Groceries|Checking & Co/)
        expect(page).toContain('2400.00')
        expect(page).toContain('class="bar over"')
    })

    it('tells the Crew Member to take every number from the book, in a home\'s words', () => {
        expect(skill).toContain('Every number you say comes from a command')
        expect(skill).toMatch(/members\s+of this workspace only/)
        expect(skill).toMatch(/Never delete, move, empty or reset the `budget` folder/)
        expect(skill.replaceAll('$RERUN_WORKSPACE', '')).not.toMatch(/rerun|coworker|\bagent\b|chief|\bbox\b|web app|business|customer/i)
    })
})

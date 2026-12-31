export type MonthLine = { category: string; spent: number; budget: number | null }
export type MonthSummary = { month: string; income: number; totalSpent: number; left: number; lines: MonthLine[] }
export function toCents(text: string | number): number
export function money(cents: number): string
export function parseCsv(text: string): Record<string, string>[]
export function monthSummary(
    month: string,
    transactions: { amount: number; category?: string | null; transfer_id?: string | null; starting_balance_flag?: boolean }[],
    categories: { id: string; name: string; is_income?: boolean }[],
    budgeted?: Record<string, number>,
): MonthSummary
export function reportHtml(summary: MonthSummary, accounts: { name: string; balance: number }[]): string

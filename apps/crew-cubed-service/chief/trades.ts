import data from './trades.json' with { type: 'json' }

// The trade map: what a person calls their business, and the Core Crew template for it. Keyed by trade slug;
// the template is found by its name at run time, because template ids differ from hub to hub.
export type Trade = { key: string; name: string; templateName: string; aliases: string[]; crew: { name: string; role: string }[] }

type TradeFile = Record<string, Omit<Trade, 'key'>>

export const TRADES: readonly Trade[] = Object.entries(data as TradeFile).map(([key, trade]) => ({ key, ...trade }))

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// The trades a person's words name: an exact name or alias first, then any trade whose name or alias appears
// in the words as a whole word ("I run a barbershop" names Barbershops).
export function matchTrades(words: string): Trade[] {
    const said = words.trim().toLowerCase().replace(/\s+/g, ' ')
    if (!said) return []
    const terms = (trade: Trade) => [trade.name.toLowerCase(), ...trade.aliases.map(alias => alias.toLowerCase())]
    const exact = TRADES.filter(trade => terms(trade).includes(said))
    const within = TRADES.filter(trade => !exact.includes(trade) && terms(trade).some(term => new RegExp(`\\b${escape(term)}\\b`).test(said)))
    return [...exact, ...within]
}

const code = (text: string) => `\`${text.replace(/`/g, "'")}\``

// The trades skill, written from the map. Names go in code spans: some trades are called "Insurance Agents".
export function renderTradesSkill(trades: readonly Trade[] = TRADES): string {
    const lines = [
        '---',
        'name: crew-cubed-trades',
        'description: The Core Crew for each trade. Read it when someone tells you their trade or asks for a worker, before you build one.',
        '---',
        '',
        '# Core Crew by trade',
        '',
        'Each line: the trade, the words people use for it, then its Core Crew template and the Crew Members in it',
        '(name and role). Find the template with `crew_list_templates`, then confirm with `ask_user` before you',
        'install it. A trade missing from the template list is not offered in this workspace: say so and offer the',
        'general Core Crew.',
        '',
    ]
    for (const trade of [...trades].sort((a, b) => a.key.localeCompare(b.key))) {
        const crew = trade.crew.map(member => `${code(member.name)} (${code(member.role)})`).join(', ')
        lines.push(`- ${code(trade.name)} [${trade.aliases.map(code).join(', ')}] → ${code(trade.templateName)}: ${crew}`)
    }
    return `${lines.join('\n')}\n`
}

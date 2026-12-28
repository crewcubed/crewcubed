// [CREW-CUBED] What Butler's changes say (docs/crew-cubed/crew-home-plan.md). Butler has every power of Chief, from the same code,
// so cards, outcomes and refusals are written once, in the words of a Work workspace, and said here in the words of a home.
import { homeWords } from '@rerun/contracts'

import type { Prepared } from './chief-changes.js'
import { PartlyMade } from './chief-partly.js'

// Every text somebody typed or picked, however deep, and each name in a row that lists several.
export function namesIn(value: unknown): string[] {
    if (typeof value === 'string') return [value, ...value.split(/\n|: |, /)].filter(Boolean)
    if (value && typeof value === 'object') return Object.values(value).flatMap(namesIn)
    return []
}

const OPEN = '\uE000'
const CLOSE = '\uE001'

// Our words become a home's; a name in `names` stays letter for letter, also one that holds a word of ours ("Chief Cook").
export function sayAtHome(text: string, names: readonly string[]): string {
    const kept = [...new Set(names)].filter(name => text.includes(name)).sort((a, b) => b.length - a.length)
    if (!kept.length) return homeWords(text)
    const pattern = new RegExp(kept.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g')
    const held: string[] = []
    const marked = text.replace(pattern, name => `${OPEN}${held.push(name) - 1}${CLOSE}`)
    return homeWords(marked).replace(new RegExp(`${OPEN}(\\d+)${CLOSE}`, 'g'), (_, at) => held[Number(at)] as string)
}

// A change, its card and all it can answer, in the words of a home. The values of the rows stay: they show what will happen.
export function preparedAtHome<I>(prepared: Prepared<I>): Prepared<I> {
    const { card, again, run, declined, landed } = prepared
    const names = [...namesIn(card.rows.map(({ value }) => value)), ...namesIn(prepared.input)]
    const say = (text: string) => sayAtHome(text, names)
    return {
        ...prepared,
        card: { title: say(card.title), rows: card.rows.map(entry => ({ ...entry, label: homeWords(entry.label) })), note: say(card.note) },
        ...(again ? { again: { title: say(again.title), note: say(again.note) } } : {}),
        run: async (org, person) => {
            try {
                return say(await run(org, person))
            } catch (err) {
                throw err instanceof PartlyMade ? new PartlyMade(say(err.message), err.unclear) : err
            }
        },
        ...(declined ? { declined: async person => say(await declined(person)) } : {}),
        ...(landed ? { landed: async () => landed().then(text => text && say(text)) } : {}),
    }
}

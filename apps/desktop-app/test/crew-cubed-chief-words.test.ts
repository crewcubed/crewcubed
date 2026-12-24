// [CREW-CUBED] What Chief says in the hosted chat reads in our words, and nobody else's text changes.
import { describe, expect, it } from 'vitest'
import { chiefWordsScript } from '../src/main/crew-cubed/chief-words-script'

type Where = { agentId?: string | null; inside?: string; answer?: boolean; fiber?: boolean }
const run = new Function('node', 'chief', 'fiberOf', 'propOf', `${chiefWordsScript()}; chiefText(node); return node.nodeValue`)

function shown(text: string, { agentId = 'chief-id', inside, answer = true, fiber = true }: Where = {}): string {
    const bubble = {}
    const closest = (selector: string) => (selector === '[data-bubble-frame]' ? (answer ? bubble : null) : inside && selector.split(', ').includes(inside) ? {} : null)
    return run({ nodeValue: text, parentElement: { closest } }, { id: 'chief-id' }, () => (fiber ? {} : null), () => agentId)
}

describe("Chief's answers on the desktop", () => {
    it('say Crew Member, his and those of the built-in one', () => {
        expect(shown('Three coworkers wait')).toBe('Three Crew Members wait')
        expect(shown('A coworker waits', { agentId: null })).toBe('A Crew Member waits')
        expect(shown('A coworker waits', { agentId: 'foreman' })).toBe('A Crew Member waits')
    })

    it.each<[string, Where]>([
        ["another Crew Member's answer", { agentId: 'aaron' }],
        ['what a person wrote', { answer: false }],
        ['code', { inside: 'code' }],
        ['a quote', { inside: 'blockquote' }],
        ['an answer whose author cannot be read', { fiber: false }],
    ])('leave %s alone', (_what, where) => expect(shown('A coworker waits', where)).toBe('A coworker waits'))
})

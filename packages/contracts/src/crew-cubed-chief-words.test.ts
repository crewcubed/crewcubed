import { describe, expect, it } from 'vitest'

import { chiefWords } from './crew-cubed-chief-words.js'

describe('what Chief says, in our words', () => {
    it.each([
        ['Three coworkers are waiting on you', 'Three Crew Members are waiting on you'],
        ['**I send work to the right coworker.** Every co-worker is built the same way.', '**I send work to the right Crew Member.** Every Crew Member is built the same way.'],
        ["Coworkers read each coworker's runs.", "Crew Members read each Crew Member's runs."],
        ['Read [the coworker page](https://x.com/coworker) first', 'Read [the Crew Member page](https://x.com/coworker) first'],
    ])('%s', (said, shown) => expect(chiefWords(said)).toBe(shown))

    it.each(['Run `list coworker`', '```\ncoworker = 1\n```', 'https://a.com/coworkers', 'See coworkers.csv', 'Ask @coworker', '> Dear coworkers, welcome', 'coworking space', 'Box and Dropbox work'])('leaves as written: %s', text => expect(chiefWords(text)).toBe(text))

    it('goes on after a code block, and while a message is still arriving', () => {
        expect(chiefWords('A coworker:\n```\ncoworker\n```\nThat coworker')).toBe('A Crew Member:\n```\ncoworker\n```\nThat Crew Member')
        expect(chiefWords('A coworker\n```\ncoworker')).toBe('A Crew Member\n```\ncoworker')
    })
})

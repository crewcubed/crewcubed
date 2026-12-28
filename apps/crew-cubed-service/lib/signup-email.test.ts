import { describe, expect, it } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { welcomeEmail, type Welcome } from './signup-email.js'

const html = (over: Partial<Welcome> = {}) => welcomeEmail('sam@fade.test', { greetingName: 'Sam', name: 'Fade Bros', home: 'The Lee House', credits: 500, ...over }).html

describe('the welcome email', () => {
    it.each([
        ['business', 'Chief knows you run Fade Bros.'],
        ['personal', 'Chief knows this one is for your personal life.'],
        ['both', 'Chief knows about Fade Bros and The Lee House.'],
        [undefined, "Tell Chief what you'd like help with, at work or at home"],
    ] as const)('fits what they picked: %s', (use, words) => {
        const mail = html({ use })
        expect(mail).toContain(words)
        expect(mail).toContain('Then he onboards the Crew Members.')
        expect(mail).not.toMatch(/worker|undefined/i)
        expect(forbiddenIn(mail.replace(/<[^>]*>|https?:\S+/g, ' '))).toEqual([])
    })

    it('promises credits only when the plan gives them', () => {
        expect(html()).toContain('500 AI credits every month')
        expect(html({ credits: 0 })).not.toContain('credits')
        expect(html({ credits: 0 })).toContain('Connect your AI')
    })

    it('writes names as text', () => {
        expect(html({ use: 'both', name: '<b>Joe', home: '"><a>' })).not.toMatch(/<b>Joe|<a>/)
    })
})

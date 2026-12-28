import { describe, expect, it } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { turnedOnEmail, welcomeEmail, type Welcome } from './signup-email.js'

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

    it.each([
        ['personal', 'Butler is ready for you', ['The Lee House is ready.', 'Say hi to Butler', 'Bring your family', 'Your plan comes with 500 AI credits every month']],
        ['both', 'Chief and Butler are ready for you', ['Fade Bros is for work, and Chief runs it. The Lee House is for home', 'Say hi to Chief and Butler', 'Kept apart', 'Each workspace comes with 500 AI credits every month']],
    ] as const)('with a workspace of its own for home: %s', (use, subject, words) => {
        const mail = welcomeEmail('sam@fade.test', { greetingName: 'Sam', name: 'Fade Bros', home: 'The Lee House', credits: 500, use, ownWorkspaces: true })
        expect(mail.subject).toBe(subject)
        for (const text of words) expect(mail.html).toContain(text)
        expect(mail.html).toContain('https://crewcubed.com/download/windows')
        expect(mail.html).not.toMatch(/undefined|Dept\./)
        expect(forbiddenIn(mail.html.replace(/<[^>]*>|https?:\S+/g, ' '))).toEqual([])
        expect(html({ use, ownWorkspaces: true, name: '<b>Joe', home: '"><a>' })).not.toMatch(/<b>Joe|<a>/)
    })

    it('leaves the email of a business as it was, whether or not home has a workspace of its own', () => {
        expect(html({ use: 'business', ownWorkspaces: true })).toBe(html({ use: 'business' }))
    })

    it('tells them the one they turned on later is ready', () => {
        const mail = turnedOnEmail('sam@fade.test', { greetingName: 'Sam', name: 'Fade <Bros>', kind: 'work', credits: 500 })
        expect(mail.subject).toBe('Chief is ready for you')
        expect(mail.html).toContain('You turned on your Work workspace, and Fade &#60;Bros&#62; is ready.')
        expect(mail.html).toContain('say hi to Chief in Crew HQ')
        expect(turnedOnEmail('sam@fade.test', { greetingName: 'Sam', name: 'x', kind: 'personal', credits: 0 }).html).not.toContain('credits')
    })

    it('writes names as text', () => {
        expect(html({ use: 'both', name: '<b>Joe', home: '"><a>' })).not.toMatch(/<b>Joe|<a>/)
    })
})

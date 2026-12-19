import { describe, expect, it } from 'vitest'
import { throughRerunSignIn } from '../src/main/crew-cubed/rerun-sign-in'

describe('throughRerunSignIn', () => {
    const hub = 'https://app.crewcubed.com'

    it("opens our hub's app sign-in on Rerun's address, ticket kept", () => {
        expect(throughRerunSignIn('https://app.crewcubed.com/api/oauth/mobile/start?t=abc.def', hub)).toBe('https://app.rerun.build/api/oauth/mobile/start?t=abc.def')
    })

    it('leaves every other link as it is', () => {
        for (const url of ['https://app.crewcubed.com/help', 'https://app.crewcubed.com/api/oauth/composio/start', 'https://evil.test/api/oauth/mobile/start?t=x', 'mailto:a@b.test', 'not a url']) expect(throughRerunSignIn(url, hub)).toBe(url)
        expect(throughRerunSignIn('https://app.crewcubed.com/api/oauth/mobile/start?t=x', null)).toBe('https://app.crewcubed.com/api/oauth/mobile/start?t=x')
    })
})

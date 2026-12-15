import { signInUrlOnRerunHost } from './crew-cubed-connect'

describe('signInUrlOnRerunHost', () => {
    it("moves the phone's tool sign-in to Rerun's host, keeping its ticket", () => {
        expect(signInUrlOnRerunHost('https://app.crewcubed.com/api/oauth/mobile/start?t=abc%2B1')).toBe('https://app.rerun.build/api/oauth/mobile/start?t=abc%2B1')
    })

    it('leaves every other link as it is', () => {
        expect(signInUrlOnRerunHost('https://app.rerun.build/api/oauth/mobile/start?t=x')).toBe('https://app.rerun.build/api/oauth/mobile/start?t=x')
        expect(signInUrlOnRerunHost('https://accounts.google.com/o/oauth2/auth?x=1')).toBe('https://accounts.google.com/o/oauth2/auth?x=1')
        expect(signInUrlOnRerunHost('https://app.crewcubed.com/api/v1/me')).toBe('https://app.crewcubed.com/api/v1/me')
    })
})

jest.mock('@/auth/supabase', () => ({ supabase: { auth: {} } }))
jest.mock('react-native-webview', () => ({ WebView: () => null }))

import { cookieAssignments, cookieValues, webConnectAvailable } from './crew-cubed-web-connect'

const decode = (value: string) => new TextDecoder().decode(Uint8Array.from(atob(value.replace(/^base64-/, '').replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))

describe('the web session cookie', () => {
    it('carries the session as base64url, the way the hub reads it', () => {
        const json = JSON.stringify({ access_token: 'a.b.c', refresh_token: '', user: { email: 'ü@x' } })
        expect(decode(cookieValues(json).join(''))).toBe(json)
    })

    it('splits a long session into numbered chunks', () => {
        const assignments = cookieAssignments(JSON.stringify({ access_token: 'x'.repeat(5000) }))
        expect(assignments).toHaveLength(3)
        expect(assignments[0]).toMatch(/^sb-[a-z0-9]+-auth-token\.0=base64-/)
        expect(assignments[2]).toMatch(/-auth-token\.2=/)
    })

    it('keeps a short session in one cookie', () => {
        expect(cookieAssignments('{}')[0]).toMatch(/^sb-[a-z0-9]+-auth-token=base64-/)
    })
})

describe('webConnectAvailable', () => {
    it('runs only the sign-ins the web route can finish', () => {
        expect(webConnectAvailable('composio')).toBe(true)
        expect(webConnectAvailable('managed')).toBe(true)
        expect(webConnectAvailable('oauth')).toBe(false)
        expect(webConnectAvailable(null)).toBe(false)
    })
})

describe('the desktop hint', () => {
    it('names the app in the Crew Cubed text', () => {
        const { translatorFor } = jest.requireActual('@/i18n/translator')
        expect((translatorFor('mobileTemplates') as (k: string, v: object) => string)('connect.onDesktop', { name: 'Notion' })).toBe('Connect Notion from the Crew Cubed desktop app. Once it is connected there, it works here too.')
    })
})

describe('endOf', () => {
    it("reads the hub's answer on the result page", () => {
        const { endOf } = jest.requireActual('./crew-cubed-web-connect')
        expect(endOf({ type: 'composio-oauth-success' })).toEqual({ status: 'finished', hubSaid: 'success' })
        expect(endOf({ type: 'composio-oauth-error', error: 'The sign-in expired.' })).toEqual({ status: 'error', message: 'The sign-in expired.' })
    })
})

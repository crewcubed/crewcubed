import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ BrowserWindow: {}, WebContentsView: class {} }))
vi.mock('../src/main/main-window', () => ({ currentTheme: () => 'light', getMainWindow: () => null, openExternal: async () => true }))
vi.mock('../src/main/messages', () => ({ shellLocale: () => 'en' }))

import { BROWSER_BAR_HEIGHT, browserBarHtml, ROOM_FOR_BAR_CSS, signInRouteOfStart, takeOAuthReturn } from '../src/main/crew-cubed/browser-sign-in'
import { BROWSER_SIGN_IN_TEXTS } from '../src/main/crew-cubed/browser-sign-in-texts'
import { SUPPORTED_LOCALES } from '@rerun/i18n'

const hub = 'https://app.crewcubed.com'

describe("the hub route of the sign-in the window opened", () => {
    it("names a Vault entry's route first", () => {
        expect(signInRouteOfStart(`${hub}/api/oauth/composio/start`, JSON.stringify({ vaultItemId: 'v 1', agentId: 'a1', key: 'gmail' }))).toBe('/api/vault/v%201')
    })

    it("names a crew member's app by its key, and an MCP server by its name", () => {
        expect(signInRouteOfStart(`${hub}/api/oauth/managed/typeform/start`, JSON.stringify({ agentId: 'a1', key: 'typeform' }))).toBe('/api/v1/agents/a1/services/typeform')
        expect(signInRouteOfStart(`${hub}/api/mcp/oauth/start`, JSON.stringify({ agentId: 'a1', serverName: 'elevenlabs', mcpUrl: 'https://mcp.elevenlabs.io/mcp' }))).toBe('/api/v1/agents/a1/mcp/elevenlabs')
    })

    it('names nothing for a body it cannot read', () => {
        expect(signInRouteOfStart(`${hub}/api/mcp/oauth/start`, 'not json')).toBeNull()
        expect(signInRouteOfStart(`${hub}/api/mcp/oauth/start`, JSON.stringify({ serverName: 'x' }))).toBeNull()
        expect(signInRouteOfStart(`${hub}/api/oauth/composio/start`, JSON.stringify({ agentId: 'a1', serverName: 'x' }))).toBeNull()
    })
})

describe("the sign-in window's browser bar", () => {
    it('has its words in every language of the app', () => {
        for (const locale of Object.keys(SUPPORTED_LOCALES) as (keyof typeof SUPPORTED_LOCALES)[]) expect(BROWSER_SIGN_IN_TEXTS[locale]?.button).toBeTruthy()
    })

    it('escapes its words and reads right to left where the language does', () => {
        const html = browserBarHtml({ hint: '<b>', button: 'Go' }, 'dark', true)
        expect(html).toContain('&lt;b&gt;')
        expect(html).toContain('dir="rtl"')
    })

    it("leaves the page room to scroll its foot above the bar, and offers to hide the bar", () => {
        expect(ROOM_FOR_BAR_CSS).toContain(`padding-bottom:${BROWSER_BAR_HEIGHT}px`)
        expect(browserBarHtml({ hint: 'Trouble?', button: 'Go' }, 'light', false)).toContain('id="hide"')
    })

    it('leaves a browser return to the page when the bar started no sign-in', () => {
        expect(takeOAuthReturn({ status: 'success', claim: 'c' })).toBe(false)
    })
})

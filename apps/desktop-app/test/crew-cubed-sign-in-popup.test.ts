import { describe, expect, it } from 'vitest'
import { isSignInPopup } from '../src/main/crew-cubed/sign-in-popup-names'

describe('isSignInPopup', () => {
    it("keeps every sign-in window of the web app in the app's session", () => {
        for (const name of ['rerun-sign-in', 'composio-oauth', 'managed-oauth', 'mcp-oauth']) expect(isSignInPopup(name)).toBe(true)
    })

    it('leaves other windows to the usual rules', () => {
        for (const name of ['', '_blank', 'export']) expect(isSignInPopup(name)).toBe(false)
    })
})

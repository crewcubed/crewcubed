// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Connecting an app (Google Calendar, Slack…) from a Crew Member's Apps panel. Rerun's desktop route
// opens `/api/oauth/mobile/start` in the system browser, a path the hub serves only on Rerun's own host:
// on app.crewcubed.com it answers "Not found". Without the `oauth` capability the hosted page runs the
// web app's own sign-in instead: a popup (sign-in-popup-names.ts), started with the app's session, that goes
// to the provider and comes back to app.crewcubed.com, where the result page tells the panel and closes.
import type { WebContents } from 'electron'
import { chromeUserAgent } from '../identity'
import { openExternal } from '../main-window'
import { isExternalUrl } from '../url-policy'
import { addEmailLinkBar } from './email-link-bar'

export { isSignInPopup } from './sign-in-popup-names'

// The popup keeps the app's session (the start route left its state cookie there) and may cross to the
// provider and back. Google refuses a sign-in in a page that names Electron, so it reads as Chrome.
export function guardSignInWindow(contents: WebContents): void {
    contents.setUserAgent(chromeUserAgent(contents.getUserAgent()))
    contents.setWindowOpenHandler(({ url }) => {
        if (isExternalUrl(url)) void openExternal(url)
        return { action: 'deny' }
    })
    const onlyWeb = (event: Electron.Event, url: string) => {
        if (/^https?:\/\//i.test(url)) return
        event.preventDefault()
    }
    contents.on('will-navigate', onlyWeb)
    contents.on('will-redirect', onlyWeb)
    addEmailLinkBar(contents)
}

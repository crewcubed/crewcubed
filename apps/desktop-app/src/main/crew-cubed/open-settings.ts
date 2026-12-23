// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A settings link of Chief's, clicked in the app: that screen opens in the main window. When the page has no
// gear to click (another page of the app, a narrow window), the link opens as a page with the steps.
import { shell } from 'electron'
import { getMainWindow } from '../main-window'
import { serverOrigin } from '../server'
import { isSameOrigin } from '../url-policy'
import { openSettingsScript, settingsScreenOf } from './open-settings-script'
import { crewServiceOrigin } from './service-call'

export function openSettingsLink(url: string): boolean {
    const screen = settingsScreenOf(url, crewServiceOrigin())
    const window = getMainWindow()
    const origin = serverOrigin()
    if (!screen || !window || !origin || !isSameOrigin(window.webContents.getURL(), origin)) return false
    window.show()
    void window.webContents
        .executeJavaScript(openSettingsScript(screen), true)
        .catch(() => false)
        .then((opened) => (opened === true ? undefined : shell.openExternal(url)))
    return true
}

import { bestEffort } from '@rerun/contracts'
import { app, type WebContents } from 'electron'
import { getMainWindow } from '../main-window'
import { serverOrigin } from '../server'
import { isSameOrigin } from '../url-policy'
import { tellPageWhoIsChief } from './chief-pin'
import { tellPagePortraitCubes } from './portrait-cubes'
import { tellPageRecent } from './recent-order'
import { tellPagePins } from './desktop-pins'
import { allCubePictures } from './cubes'
import { hasCollab } from './collab'
import { crewServiceOrigin } from './service-call'
import { hostedPageScript } from './hosted-page-script'
import { deptRoomPicture } from './dept-room'
import './template-cubes'

// [CREW-CUBED] What Crew Cubed adds to the hosted app's pages inside the desktop app. The pages are
// Rerun Cloud's, served at app.crewcubed.com: only this app's windows get these additions, a browser
// gets the page as it is. Imported once from src/main/index.ts.

let script: string | null = null

function addToHostedPage(contents: WebContents): void {
    const origin = serverOrigin()
    if (!origin || !isSameOrigin(contents.getURL(), origin)) return
    script ??= hostedPageScript(hasCollab())
    bestEffort(
        contents.executeJavaScript(script, true).then(() => {
            if (getMainWindow()?.webContents !== contents) return
            tellPageWhoIsChief(contents)
            tellPagePortraitCubes(contents)
            tellPageRecent(contents)
            tellPagePins(contents)
            return contents.executeJavaScript(`window.__crewCubedCubes?.(${JSON.stringify(allCubePictures())}); window.__crewCubedDeptRoom?.(${JSON.stringify(deptRoomPicture())}); window.__crewCubedSettingsLinks?.(${JSON.stringify(crewServiceOrigin())})`, true)
        }),
        'crew-cubed hosted page',
    )
}

app.on('web-contents-created', (_event, contents) => {
    contents.on('dom-ready', () => addToHostedPage(contents))
})

import { app, BrowserWindow, globalShortcut, session as electronSession } from 'electron'
import { spawn } from 'node:child_process'
import { join, resolve } from 'node:path'
import { completeFromLink } from './browser-sign-in'
import { deepLinkInArgv, parseDeepLink } from './deep-links'
import { APP_ID, CHANNEL, EXECUTABLE_NAME, PRODUCT_NAME, SCHEMES, shellUserAgent } from './identity'
import { registerIpcHandlers } from './ipc-handlers'
import { startNotchIsland } from './notch-island'
import { startBatteryMotion } from './battery-motion'
import { IPC_EVENTS } from '../shared/ipc-channels'
import { registerLocalScheme } from './local-pages'
import { openFindBar } from './find-bar'
import { hostsBrowser } from './in-app-browser'
import { createMainWindow, getMainWindow, loadAppPath, openLink, openNewWindow, reloadApp, showIncompatiblePage, showMainWindow, showServerPicker } from './main-window'
import { installMenu } from './menu'
import { registerCrewBlocks } from './crew-blocks/register' // [CREW-CUBED] Blocks
import { registerCrewShell } from './crew-cubed/local-shell/register' // [CREW-CUBED] local shell pages
import { registerCrewUpgrades } from './crew-cubed/upgrades' // [CREW-CUBED] Upgrades
import { registerCubeMaker } from './crew-cubed/cube-maker' // [CREW-CUBED] custom cubes
import { openSharedCopy, registerCrewSharedCopy } from './crew-cubed/shared-copy' // [CREW-CUBED] share links
import { registerInviteDepts } from './crew-cubed/invite-depts' // [CREW-CUBED] invite depts
import { registerOtherWorkspace } from './crew-cubed/other-workspace' // [CREW-CUBED] The plan's other workspace
import { registerCrewRequests } from './crew-cubed/chief-requests' // [CREW-CUBED] Chief asks an admin
import { onMessagesChange } from './messages'
import { partitionFor, serverOrigin } from './server'
import { checkServer } from './server-check'
import { checkForUpdates, startUpdater } from './updater'
import { createTray, desktopSettings, refreshTray, startedAtLogin } from './native'
import { onQuickAskShortcutChange, restoreQuickAskShortcuts, toggleQuickAsk, voiceQuickAsk } from './quick-ask'
import { confirmQuitWithJobs, hasLinkedComputers, onRemoteComputerChange, remoteComputerTrayItems, startRemoteComputer, stopRemoteComputer } from './remote-computer'
import './crew-cubed/hosted-page' // [CREW-CUBED] our additions to the hosted app's pages
import { takeOAuthReturn } from './crew-cubed/browser-sign-in' // [CREW-CUBED]
import { waylandSession } from './remote-computer/screen/helper'

// Each channel keeps its own data: a staging or development app never reads the production session.
app.setName(PRODUCT_NAME)
// Windows shows a notification only for the app its shortcut names, by this id.
if (process.platform === 'win32') app.setAppUserModelId(APP_ID)
// Linux docks match the badge and the global shortcut portal by the app's desktop entry.
if (process.platform === 'linux') app.setDesktopName(`${EXECUTABLE_NAME}.desktop`)
// On X11, through XWayland in a Wayland session: there the app places its windows (the overlay of screen
// control, the coworker dock, Quick ask) and keeps them on top, which Wayland lets no app do. A person may
// still start it with --ozone-platform=wayland. Electron picks its platform, and writes it among its own
// switches, before this code runs: the app starts again with the switch, as a plain child (app.relaunch
// forbids new privileges, which breaks Chromium's sandbox and an AppImage's mount), and this one quits
// without taking the single instance lock.
const restartsOnX11 = waylandSession() && !process.argv.some(arg => arg === '--ozone-platform' || arg.startsWith('--ozone-platform='))
if (restartsOnX11) spawn(process.env.APPIMAGE || process.execPath, [...process.argv.slice(1), '--ozone-platform=x11'], { detached: true, stdio: 'inherit' }).unref()
const userDataOverride = !app.isPackaged || CHANNEL !== 'stable' ? process.env.RERUN_DESKTOP_USER_DATA : undefined
app.setPath('userData', userDataOverride ?? join(app.getPath('appData'), PRODUCT_NAME))

registerLocalScheme()

// Links to the app's scheme: macOS sends them as `open-url`, before `ready` for the one that launched
// the app; Windows and Linux start a second instance with the link in its arguments.
let ready = false
const waitingLinks: string[] = []

function receiveLink(raw: string): void {
    if (!ready) {
        waitingLinks.push(raw)
        return
    }
    const link = parseDeepLink(raw, SCHEMES)
    if (link?.kind === 'auth-callback') void completeFromLink(link.code, link.state)
    if (link?.kind === 'share') {
        showMainWindow()
        openSharedCopy(link.code) // [CREW-CUBED] share links
    }
    if (link?.kind === 'open') {
        showMainWindow()
        loadAppPath(link.path)
    }
    if (link?.kind === 'oauth-return') {
        showMainWindow()
        if (!takeOAuthReturn(link.result)) getMainWindow()?.webContents.send(IPC_EVENTS.oauthReturn, link.result) // [CREW-CUBED] browser-sign-in.ts
    }
}

app.on('open-url', (event, url) => {
    event.preventDefault()
    receiveLink(url)
})

if (restartsOnX11 || !app.requestSingleInstanceLock()) {
    app.quit()
} else {
    app.on('second-instance', (_event, argv) => {
        showMainWindow()
        const link = deepLinkInArgv(argv, SCHEMES)
        if (link) receiveLink(link)
    })
    const launchLink = deepLinkInArgv(process.argv, SCHEMES)
    if (launchLink) waitingLinks.push(launchLink)
    void app.whenReady().then(start)
}

// A packaged app declares its scheme in its bundle; registering it again makes it the handler. Run
// from the sources, only Windows can point the scheme at Electron with the app's path; macOS and
// Linux need the packaged app.
function registerScheme(): void {
    for (const scheme of SCHEMES) {
        if (app.isPackaged) app.setAsDefaultProtocolClient(scheme)
        else if (process.platform === 'win32' && process.argv[1]) app.setAsDefaultProtocolClient(scheme, process.execPath, [resolve(process.argv[1])])
    }
}

// No page of any origin may embed a <webview>: it would run outside every rule set here.
app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => event.preventDefault())
})

app.on('activate', () => {
    if (getMainWindow()) showMainWindow()
    else createMainWindow(serverOrigin())
})

// An update installs through a quit too: with a job running, the person can keep it running and the
// update waits for the next quit.
app.on('before-quit', event => {
    if (!confirmQuitWithJobs()) event.preventDefault()
})

app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    stopRemoteComputer()
})

// A linked computer stays reachable with its windows closed, on Linux without a tray too: the
// person quits it from the tray or the menu.
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !hasLinkedComputers()) app.quit()
})

function menu(): void {
    installMenu({
        // The window in front when it hosts Rerun's browser (a second window), the main one otherwise.
        openLink: (url) => {
            const focused = BrowserWindow.getFocusedWindow()?.webContents
            void openLink(url, focused && hostsBrowser(focused) ? focused : getMainWindow()?.webContents)
        },
        openFind: () => {
            const window = getMainWindow()
            if (window) openFindBar(window)
        },
        // The page opens its Preferences on ⌘, (ControlCenter.tsx of the web app): the menu presses it, with no message to version.
        // A ⌘, from the main window that reaches the menu is one the page left (a dialog open, a shortcut being recorded).
        openSettings: pressedIn => {
            const window = getMainWindow()
            if (!window || pressedIn === window) return
            showMainWindow()
            for (const type of ['keyDown', 'keyUp'] as const) window.webContents.sendInputEvent({ type, keyCode: ',', modifiers: ['meta'] })
        },
        checkForUpdates: () => void checkForUpdates(true),
        reload: () => reloadApp(),
        quickAsk: () => toggleQuickAsk(),
        voiceQuickAsk: () => voiceQuickAsk(),
        newWindow: () => void openNewWindow(),
    })
}

// The window loads at once; the server is asked in parallel whether it serves this version. An
// unreachable server is the offline page's business, the window finds out by itself.
async function verifyServer(origin: string): Promise<void> {
    const session = electronSession.fromPartition(partitionFor(origin))
    const check = await checkServer(origin, app.getVersion(), session.fetch.bind(session))
    if (check.status === 'shell-too-old') showIncompatiblePage(check.minShellVersion)
    if (check.status === 'not-rerun') showServerPicker({ error: 'notRerun' })
}

function start(): void {
    app.userAgentFallback = shellUserAgent(app.userAgentFallback)
    registerIpcHandlers()
    startNotchIsland()
    startBatteryMotion()
    registerCrewBlocks() // [CREW-CUBED] Blocks
    registerCrewShell() // [CREW-CUBED] local shell pages
    registerCrewUpgrades() // [CREW-CUBED] Upgrades
    registerCrewSharedCopy() // [CREW-CUBED] share links
    registerCubeMaker() // [CREW-CUBED] custom cubes
    registerInviteDepts() // [CREW-CUBED] invite depts
    registerOtherWorkspace() // [CREW-CUBED] The plan's other workspace
    registerCrewRequests() // [CREW-CUBED] Chief asks an admin
    // Before the menu and the tray: both print the shortcuts.
    const settings = desktopSettings()
    restoreQuickAskShortcuts({ text: settings.quickAskShortcut ?? null, voice: settings.quickAskVoiceShortcut ?? null })
    menu()
    onMessagesChange(menu)
    onMessagesChange(refreshTray)
    onQuickAskShortcutChange(menu)
    const origin = serverOrigin()
    createMainWindow(origin, { hidden: startedAtLogin() })
    createTray({ checkForUpdates: () => void checkForUpdates(true), quit: () => app.quit(), extraItems: remoteComputerTrayItems })
    onRemoteComputerChange(refreshTray)
    startRemoteComputer()
    if (origin) void verifyServer(origin)
    startUpdater()
    registerScheme()
    ready = true
    for (const link of waitingLinks.splice(0)) receiveLink(link)
}

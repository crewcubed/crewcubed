// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew Collab inside the main window: a sandboxed view with a session of its own and no preload, below the
// title bar. It shows Collab's own pages and nothing else, and shares nothing with the hub's page.

import { createHash } from 'node:crypto'
import { basename } from 'node:path'
import { existsSync } from 'node:fs'
import { app, Notification, session as electronSession, shell, WebContentsView, type BrowserWindow, type Session } from 'electron'
import { bestEffort, COLLAB_OPEN_PATH, COLLAB_TICKET_HEADER, collabLink, type CollabNotice, type CollabScreen } from '@rerun/contracts'
import { blocksStrings } from '../../shared/crew-blocks/strings'
import { uniqueDownloadPath } from '../download-path'
import { shellPlatform, shellUserAgent } from '../identity'
import { openExternal, TITLE_BAR_HEIGHT } from '../main-window'
import { shellLocale } from '../messages'
import { LOCAL_ORIGIN } from '../url-policy'
import { FLOATING_BOTTOM } from '../crew-blocks/bar'
import { decideCollabPermission, noticePage } from './collab-model'

const RETRY_URL = `${LOCAL_ORIGIN}/crew-collab-retry`

let prepared: Session | null = null
// Collab hands a file over from its storage, another address: a link that saves one ends up there.
const MAX_STORAGE_ADDRESSES = 100
const storageAddresses = new Set<string>()
// A view opens only once what the one before left is gone: clearing late would take the new cookie too.
let clearing: Promise<void> = Promise.resolve()

function clear(session: Session, options?: Electron.ClearStorageDataOptions): Promise<void> {
    clearing = clearing.then(() => session.clearStorageData(options)).catch(() => {})
    return clearing
}

function originOfUrl(raw: string | undefined): string {
    try {
        return raw ? new URL(raw).origin : ''
    } catch {
        return ''
    }
}

// Held until clicked or closed: one the garbage collector takes stops answering clicks.
const told = new Set<Notification>()

// To Downloads, as every download of the app, but told by the system: what Collab saves is no business of the hub's page.
function saveDownload(item: Electron.DownloadItem): void {
    const path = uniqueDownloadPath(app.getPath('downloads'), item.getFilename(), existsSync)
    item.setSavePath(path)
    item.once('done', (_event, state) => {
        if (state === 'cancelled') return
        const isSaved = state === 'completed'
        if (isSaved && process.platform === 'darwin') app.dock?.downloadFinished(path)
        if (!Notification.isSupported()) return
        const words = blocksStrings(shellLocale()).collab
        const note = new Notification({ title: basename(path), body: isSaved ? words.saved : words.notSaved, silent: true })
        told.add(note)
        note.on('close', () => told.delete(note))
        note.on('click', () => {
            told.delete(note)
            if (isSaved) shell.showItemInFolder(path)
        })
        note.show()
    })
}

function prepareCollabSession(origin: string): Session {
    const session = electronSession.fromPartition(`persist:collab-${createHash('sha256').update(origin).digest('hex').slice(0, 16)}`)
    if (prepared === session) return session
    prepared = session
    session.setUserAgent(shellUserAgent(session.getUserAgent()))
    session.on('will-download', (_event, item) => saveDownload(item))
    session.setPermissionRequestHandler((contents, permission, callback, details) => {
        const mediaTypes = 'mediaTypes' in details ? details.mediaTypes : undefined
        callback(decideCollabPermission({ permission, requestingOrigin: originOfUrl(details.requestingUrl ?? contents?.getURL()), mediaTypes }, origin))
    })
    session.setPermissionCheckHandler((_contents, permission, requestingOrigin, details) => decideCollabPermission({ permission, requestingOrigin: originOfUrl(requestingOrigin), mediaType: 'mediaType' in details ? details.mediaType : undefined }, origin))
    // Chromium sends the first load's headers again after a redirect: the ticket goes to one page only.
    session.webRequest.onBeforeSendHeaders(({ url, requestHeaders }, callback) => {
        const ticket = Object.keys(requestHeaders).find((name) => name.toLowerCase() === COLLAB_TICKET_HEADER)
        if (ticket && url !== `${origin}${COLLAB_OPEN_PATH}`) delete requestHeaders[ticket]
        callback({ requestHeaders })
    })
    session.webRequest.onBeforeRedirect(({ url, redirectURL }) => {
        if (collabLink(url, origin) !== 'file') return
        storageAddresses.add(redirectURL)
        if (storageAddresses.size > MAX_STORAGE_ADDRESSES) storageAddresses.delete(storageAddresses.values().next().value!)
    })
    if (process.platform !== 'darwin') session.setSpellCheckerLanguages(app.getPreferredSystemLanguages().filter((language) => session.availableSpellCheckerLanguages.includes(language)))
    return session
}

export type CollabView = {
    readonly main: BrowserWindow
    shown: () => boolean
    show: () => void
    hide: () => void
    draw: (screen: CollabScreen) => void
    destroy: () => void
}

export type CollabViewEvents = { landed: (url: string, status: number) => void; lost: () => void; retry: () => void }

// Signing out leaves nothing behind on this computer.
export function forgetCollab(origin: string): Promise<void> {
    return clear(prepareCollabSession(origin))
}

export function createCollabView(main: BrowserWindow, origin: string, events: CollabViewEvents): CollabView {
    const session = prepareCollabSession(origin)
    // Every opening starts from a new ticket, never from a cookie an earlier run left.
    const ready = clear(session, { storages: ['cookies'] })
    const view = new WebContentsView({ webPreferences: { session, sandbox: true, contextIsolation: true, nodeIntegration: false } })
    const contents = view.webContents
    let shown = false
    let destroyed = false
    let drawn = 0
    let noticed = false
    let entered = false

    // A page that didn't load is did-fail-load's to tell.
    const load = (url: string, options?: Electron.LoadURLOptions) => bestEffort(contents.loadURL(url, options), 'crew-collab load')

    // `false` for a page that must not load here; a link goes where links go.
    function mayGo(url: string): boolean {
        const link = storageAddresses.has(url) ? 'file' : collabLink(url, origin)
        if (link === 'stay') return true
        if (link === 'file') contents.downloadURL(url)
        else if (link === 'outside') void openExternal(url)
        return false
    }

    contents.on('will-frame-navigate', (event) => {
        if (!event.isMainFrame) {
            if (originOfUrl(event.url) !== origin && !/^(about:blank|about:srcdoc|blob:)/.test(event.url)) event.preventDefault()
            return
        }
        if (noticed) {
            event.preventDefault()
            if (event.url === RETRY_URL) events.retry()
            return
        }
        if (!mayGo(event.url)) event.preventDefault()
    })
    contents.on('will-redirect', (event) => {
        if (!event.isMainFrame) {
            if (originOfUrl(event.url) !== origin) event.preventDefault()
            return
        }
        // The server of Collab itself never sends the view elsewhere, but for a file.
        if (storageAddresses.has(event.url)) contents.downloadURL(event.url)
        else if (collabLink(event.url, origin) === 'stay') return
        event.preventDefault()
    })
    contents.setWindowOpenHandler(({ url }) => {
        if (!noticed && mayGo(url)) load(url)
        return { action: 'deny' }
    })
    contents.on('did-navigate', (_event, url, status) => {
        // The notices are no place to go back to.
        if (!noticed && !entered) contents.navigationHistory.clear()
        entered = !noticed
        events.landed(url, status)
    })
    contents.on('did-navigate-in-page', (_event, url, isMainFrame) => isMainFrame && events.landed(url, 200))
    contents.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => {
        const ABORTED = -3
        if (isMainFrame && code !== ABORTED && !noticed) events.lost()
    })
    contents.on('render-process-gone', () => events.lost())

    function place(): void {
        if (!shown || destroyed || main.isDestroyed()) return
        const [width = 0, height = 0] = main.getContentSize()
        const top = main.isFullScreen() ? FLOATING_BOTTOM : TITLE_BAR_HEIGHT[shellPlatform()]
        view.setBounds({ x: 0, y: top, width: Math.max(1, width), height: Math.max(1, height - top) })
    }
    const layoutEvents = ['resize', 'enter-full-screen', 'leave-full-screen'] as const
    for (const name of layoutEvents) main.on(name as 'resize', place)

    function notice(why: CollabNotice | null): void {
        noticed = true
        const words = blocksStrings(shellLocale()).collab
        load(noticePage(why ? words[why] : words.opening, why ? { label: words.tryAgain, href: RETRY_URL } : null))
    }

    function draw(screen: CollabScreen): void {
        const mine = ++drawn
        if (destroyed || contents.isDestroyed()) return
        if (screen.kind !== 'page') return notice(screen.kind === 'notice' ? screen.why : null)
        const { ticket } = screen
        bestEffort(
            ready.then(() => {
                if (mine !== drawn || destroyed || contents.isDestroyed()) return
                noticed = false
                load(`${origin}${COLLAB_OPEN_PATH}`, { extraHeaders: `${COLLAB_TICKET_HEADER}: ${ticket}\n` })
            }),
            'crew-collab open',
        )
    }

    function show(): void {
        if (destroyed || main.isDestroyed()) return
        if (shown) main.contentView.removeChildView(view)
        main.contentView.addChildView(view)
        shown = true
        place()
        if (main.isFocused()) contents.focus()
    }

    function hide(): void {
        if (!shown || destroyed) return
        shown = false
        if (main.isDestroyed()) return
        main.contentView.removeChildView(view)
        if (main.isFocused()) main.webContents.focus()
    }

    function destroy(): void {
        if (destroyed) return
        hide()
        destroyed = true
        if (!main.isDestroyed()) for (const name of layoutEvents) main.off(name as 'resize', place)
        if (!contents.isDestroyed()) contents.close()
    }

    return { main, shown: () => shown && !destroyed, show, hide, draw, destroy }
}

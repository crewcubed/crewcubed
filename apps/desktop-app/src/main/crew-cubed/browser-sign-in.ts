// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Connecting an app runs in the web app's own sign-in window on app.crewcubed.com, where the app's consent screen
// names Crew Cubed (Jason, 2026-12-19). A sign-in that cannot finish there (an email link opens in the default
// browser, which has none of the app's session) takes the bar at the foot of the window: "Use your browser" closes
// the window and runs the same sign-in the way Rerun's desktop app does, on Rerun's address (rerun-sign-in.ts):
// the page asks its hub for a ticket, the browser signs in and comes back through `rerun-desktop://oauth/callback`,
// and the page claims the sign-in with its own session. The bar knows which app is signing in from the start
// request the web app sent just before it opened the window.
import { BrowserWindow, WebContentsView, type Session, type WebContents } from 'electron'
import { bestEffort, type DesktopOAuthReturn } from '@rerun/contracts'
import { currentTheme, getMainWindow, openExternal } from '../main-window'
import { shellLocale } from '../messages'
import { BROWSER_SIGN_IN_TEXTS, type BrowserSignInTexts } from './browser-sign-in-texts'

export const BROWSER_BAR_HEIGHT = 48
// The bar's button navigates here; the bar never loads it.
const USE_BROWSER = 'https://crew-cubed.invalid/use-browser'
const HIDE_BAR = 'https://crew-cubed.invalid/hide-bar'
// The window's page always fills the window (Electron's content view), so the bar lies over its foot: the page
// gets room to scroll its last lines (ElevenLabs' Authorize button, 2026-12-19) above it.
export const ROOM_FOR_BAR_CSS = `html{scroll-padding-bottom:${BROWSER_BAR_HEIGHT}px!important}body{box-sizing:border-box!important;padding-bottom:${BROWSER_BAR_HEIGHT}px!important}`
const RETURN_TIMEOUT_MS = 10 * 60_000
const START_URLS = ['*://*/api/mcp/oauth/start', '*://*/api/oauth/composio/start', '*://*/api/oauth/managed/*/start']

type StartBody = { vaultItemId?: unknown; agentId?: unknown; key?: unknown; serverName?: unknown }

// The hub route the desktop's browser sign-in goes through (apps/ui/lib/desktop-shell/service-sign-in.ts `routeOf`),
// read from the body of the start request that opened the sign-in window.
export function signInRouteOfStart(url: string, body: string): string | null {
    let start: StartBody
    try {
        start = JSON.parse(body) as StartBody
    } catch {
        return null
    }
    const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : null)
    const vaultItemId = text(start.vaultItemId)
    if (vaultItemId) return `/api/vault/${encodeURIComponent(vaultItemId)}`
    const agentId = text(start.agentId)
    if (!agentId) return null
    const agent = `/api/v1/agents/${encodeURIComponent(agentId)}`
    const key = text(start.key)
    if (key) return `${agent}/services/${encodeURIComponent(key)}`
    const serverName = text(start.serverName)
    return serverName && new URL(url).pathname === '/api/mcp/oauth/start' ? `${agent}/mcp/${encodeURIComponent(serverName)}` : null
}

let lastRoute: string | null = null
let waitingReturn: ((result: DesktopOAuthReturn) => void) | null = null

export function watchSignInStarts(session: Session): void {
    session.webRequest.onBeforeRequest({ urls: START_URLS }, (details, callback) => {
        const bytes = details.method === 'POST' ? details.uploadData?.[0]?.bytes : undefined
        if (bytes) lastRoute = signInRouteOfStart(details.url, bytes.toString('utf8'))
        callback({})
    })
}

// A browser sign-in's return, taken here when this bar started it; the page then hears nothing of it.
export function takeOAuthReturn(result: DesktopOAuthReturn): boolean {
    if (!waitingReturn) return false
    waitingReturn(result)
    return true
}

export function browserBarHtml(texts: BrowserSignInTexts, theme: 'light' | 'dark', rtl: boolean): string {
    const dark = theme === 'dark'
    const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    return `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><meta charset="utf-8"><style>
html,body{margin:0;height:100%;font:12px/1.3 system-ui,-apple-system,sans-serif;background:${dark ? '#1c1c1e' : '#f5f5f7'};color:${dark ? '#e5e5ea' : '#3a3a3c'}}
body{display:flex;align-items:center;justify-content:center;gap:10px;padding:0 12px;box-sizing:border-box;border-top:1px solid ${dark ? '#2c2c2e' : '#e5e5ea'}}
button{flex:none;font:600 12px system-ui,-apple-system,sans-serif;padding:7px 12px;border-radius:8px;border:0;cursor:pointer;background:${dark ? '#f5f5f7' : '#1c1c1e'};color:${dark ? '#1c1c1e' : '#fff'};transition:opacity .15s ease}
button:hover{opacity:.85}
#hide{position:absolute;inset-inline-end:8px;background:none;color:inherit;font-size:16px;padding:4px 8px;opacity:.6}
</style><body><span>${escape(texts.hint)}</span><button onclick="location.href='${USE_BROWSER}'">${escape(texts.button)}</button><button id="hide" aria-label="×" onclick="location.href='${HIDE_BAR}'">×</button></body></html>`
}

export function addBrowserBar(signIn: WebContents): void {
    const window = BrowserWindow.fromWebContents(signIn)
    const route = lastRoute
    if (!window || !route) return
    const locale = shellLocale()
    const texts = BROWSER_SIGN_IN_TEXTS[locale] ?? BROWSER_SIGN_IN_TEXTS.en
    const view = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: true, spellcheck: false } })
    const bar = view.webContents
    bar.setWindowOpenHandler(() => ({ action: 'deny' }))
    bar.on('will-navigate', (event, url) => {
        event.preventDefault()
        if (url === HIDE_BAR) hide()
        if (url !== USE_BROWSER) return
        window.close()
        void signInInBrowser(route)
    })
    const makeRoom = () => bestEffort(signIn.insertCSS(ROOM_FOR_BAR_CSS), 'room for the browser bar')
    signIn.on('dom-ready', makeRoom)
    makeRoom()
    const hide = () => {
        signIn.off('dom-ready', makeRoom)
        window.off('resize', place)
        window.contentView.removeChildView(view)
        bar.close()
    }
    void bar.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(browserBarHtml(texts, currentTheme(), locale === 'ar' || locale === 'he'))}`)

    const place = () => {
        if (window.isDestroyed()) return
        const [width, height] = window.getContentSize()
        view.setBounds({ x: 0, y: Math.max(0, height - BROWSER_BAR_HEIGHT), width, height: BROWSER_BAR_HEIGHT })
    }
    const [width, height] = window.getSize()
    window.setSize(width, height + BROWSER_BAR_HEIGHT)
    window.contentView.addChildView(view)
    place()
    window.on('resize', place)
    window.once('closed', () => {
        if (!bar.isDestroyed()) bar.close()
    })
}

// The page runs the hub calls itself, with its own session, as Rerun's `signInThroughBrowser` does.
async function pagePost<T>(page: WebContents, path: string, body?: object): Promise<T | null> {
    const init = body ? `{ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }` : `{ method: 'POST' }`
    return (await page.executeJavaScript(`fetch(${JSON.stringify(path)}, ${init}).then(r => r.ok ? r.json().catch(() => ({})) : null).catch(() => null)`)) as T | null
}

async function signInInBrowser(route: string): Promise<void> {
    const page = getMainWindow()?.webContents
    if (!page || page.isDestroyed()) return
    const ticket = await pagePost<{ url?: string }>(page, `${route}/connect`)
    if (!ticket?.url) return
    waitingReturn?.({ status: 'error', message: '' })
    const returned = new Promise<DesktopOAuthReturn | null>((resolve) => {
        const timer = setTimeout(() => finish(null), RETURN_TIMEOUT_MS)
        const finish = (result: DesktopOAuthReturn | null) => {
            clearTimeout(timer)
            waitingReturn = null
            resolve(result)
        }
        waitingReturn = finish
    })
    await openExternal(ticket.url)
    const result = await returned
    if (!result || result.status !== 'success' || page.isDestroyed()) return
    if (result.claim && !(await pagePost(page, `${route}/authorized`, { claim: result.claim }))) return
    page.reload()
}

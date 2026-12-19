// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A sign-in that sends an email link (ElevenLabs and others) cannot finish from the email: the link opens in
// the default browser, which has none of the app's session, and Rerun's browser sign-in route is closed on
// our address (sign-in-window.ts). This bar at the foot of the sign-in window opens the link the person
// copied from the email in the window itself, where the sign-in started.
import { BrowserWindow, clipboard, WebContentsView, type WebContents } from 'electron'
import { currentTheme } from '../main-window'
import { shellLocale } from '../messages'
import { EMAIL_LINK_TEXTS, type EmailLinkTexts } from './email-link-texts'

export const EMAIL_LINK_BAR_HEIGHT = 48
// The bar's button navigates here; the bar never loads it.
const OPEN_LINK = 'https://crew-cubed.invalid/open-link'

export function linkFromClipboard(text: string): string | null {
    const candidate = text.trim()
    if (!/^https:\/\/\S+$/i.test(candidate)) return null
    try {
        return new URL(candidate).toString()
    } catch {
        return null
    }
}

export function emailLinkBarHtml(texts: EmailLinkTexts, theme: 'light' | 'dark', rtl: boolean): string {
    const dark = theme === 'dark'
    const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    return `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><meta charset="utf-8"><style>
html,body{margin:0;height:100%;font:12px/1.3 system-ui,-apple-system,sans-serif;background:${dark ? '#1c1c1e' : '#f5f5f7'};color:${dark ? '#e5e5ea' : '#3a3a3c'}}
body{display:flex;align-items:center;gap:10px;padding:0 12px;box-sizing:border-box;border-top:1px solid ${dark ? '#2c2c2e' : '#e5e5ea'}}
#hint{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
button{flex:none;font:600 12px system-ui,-apple-system,sans-serif;padding:7px 12px;border-radius:8px;border:0;cursor:pointer;background:${dark ? '#f5f5f7' : '#1c1c1e'};color:${dark ? '#1c1c1e' : '#fff'};transition:opacity .15s ease}
button:hover{opacity:.85}
</style><body><span id="hint">${escape(texts.hint)}</span><button onclick="location.href='${OPEN_LINK}'">${escape(texts.button)}</button></body></html>`
}

export function addEmailLinkBar(signIn: WebContents): void {
    const window = BrowserWindow.fromWebContents(signIn)
    if (!window) return
    const locale = shellLocale()
    const texts = EMAIL_LINK_TEXTS[locale] ?? EMAIL_LINK_TEXTS.en
    const view = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: true, spellcheck: false } })
    const bar = view.webContents
    bar.setWindowOpenHandler(() => ({ action: 'deny' }))
    bar.on('will-navigate', (event, url) => {
        event.preventDefault()
        if (url === OPEN_LINK) void openCopiedLink()
    })
    const openCopiedLink = async () => {
        const link = linkFromClipboard(await clipboard.readText())
        if (signIn.isDestroyed()) return
        if (link) await signIn.loadURL(link)
        else await bar.executeJavaScript(`document.getElementById('hint').textContent = ${JSON.stringify(texts.noLink)}`)
    }
    void bar.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(emailLinkBarHtml(texts, currentTheme(), locale === 'ar' || locale === 'he'))}`)

    const place = () => {
        if (window.isDestroyed()) return
        const [width, height] = window.getContentSize()
        view.setBounds({ x: 0, y: Math.max(0, height - EMAIL_LINK_BAR_HEIGHT), width, height: EMAIL_LINK_BAR_HEIGHT })
    }
    const [width, height] = window.getSize()
    window.setSize(width, height + EMAIL_LINK_BAR_HEIGHT)
    window.contentView.addChildView(view)
    place()
    window.on('resize', place)
    window.once('closed', () => bar.close())
}

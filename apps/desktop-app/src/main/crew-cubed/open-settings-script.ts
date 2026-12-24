// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Opens one screen of the hosted page's Settings by its address, `?settings=<page>` (Rerun's usePanelLinks), without a
// reload. Answers whether it got there (docs/crew-cubed/designs/chief-setup-and-coach.md).
import { SETTINGS_SCREENS, type SettingsScreen } from '@rerun/contracts'

const pageOf = (screen: SettingsScreen) => (screen === 'notifications' ? 'coworker_notifications' : screen)

// The screen a link of the service opens (`<service>/open/<screen>`), or null for any other link.
export function settingsScreenOf(url: string, service: string | null): SettingsScreen | null {
    if (!service) return null
    const named = SETTINGS_SCREENS.find((screen) => url === `${service}/open/${screen}`)
    return named ?? null
}

export const openSettingsScript = (screen: SettingsScreen): string => `(${OPEN_SCREEN})(${JSON.stringify(pageOf(screen))})`

const OPEN_SCREEN = `async (PAGE) => {
    const view = () => document.querySelector('[data-settings-view]')
    const address = (page) => {
        const url = new URL(location.href)
        if (page) url.searchParams.set('settings', page)
        else url.searchParams.delete('settings')
        return url.pathname + url.search + url.hash
    }
    const wait = async (done) => {
        for (let i = 0; i < 60; i++) {
            if (done()) return true
            await new Promise((next) => setTimeout(next, 50))
        }
        return false
    }
    const there = () => new URL(location.href).searchParams.get('settings') === PAGE
    if (view()) {
        if (there()) return true
        // The page reads its address only while Settings are closed: they close as on Back.
        history.replaceState(null, '', address(null))
        dispatchEvent(new PopStateEvent('popstate'))
        if (!(await wait(() => !view()))) return false
    }
    history.pushState(null, '', address(PAGE))
    if (!(await wait(view))) {
        history.replaceState(null, '', address(null))
        return false
    }
    // A screen this person may not open moves the address to another one.
    await new Promise((next) => setTimeout(next, 150))
    return there()
}`

// The part of the hosted page script that opens the screen by itself when Chief answers with its link, so nobody has to
// click. Only right after this person asked, here: the words they typed last must stand in one of the messages just above
// the link, which came after them. Each typed message opens one screen at most, so an old chat, or a link nobody asked for, opens nothing.
export function openAskedScreenScript(): string {
    return `
    const SETTINGS_PAGES = ${JSON.stringify(Object.fromEntries(SETTINGS_SCREENS.map((screen) => [screen, pageOf(screen)])))}
    const openScreen = ${OPEN_SCREEN}
    const ASKED_MS = 10 * 60_000
    const ABOVE = 3
    let service = null
    let typed = null
    const plain = (text) => text.toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, '')

    const messageRows = () => [...document.querySelectorAll('[data-message-id]')]

    window.__crewCubedSettingsLinks = (origin) => { service = origin; soon() }
    document.addEventListener('input', (event) => {
        const field = event.target.closest?.('textarea, [contenteditable="true"]')
        const words = field ? plain(field.value ?? field.textContent ?? '').slice(0, 80) : ''
        if (words.length > 3) typed = { words, field, at: Date.now(), place: location.pathname + location.search, there: new Set(messageRows().map((row) => row.dataset.messageId)) }
    }, true)

    function openAskedScreen() {
        if (!service || !typed) return
        if (Date.now() - typed.at > ASKED_MS) { typed = null; return }
        const rows = messageRows()
        const last = rows.at(-1)
        if (!last || typed.there.has(last.dataset.messageId)) return
        // Not sent yet, or another chat. A new chat gets its address with its first message.
        if (typed.field.isConnected && plain(typed.field.value ?? typed.field.textContent ?? '')) return
        if (typed.there.size && typed.place !== location.pathname + location.search) return
        const link = [...last.querySelectorAll('a[href]')].find((a) => a.href.startsWith(service + '/open/'))
        const page = link && Object.hasOwn(SETTINGS_PAGES, link.href.slice(service.length + 6)) ? SETTINGS_PAGES[link.href.slice(service.length + 6)] : null
        if (!page || !rows.slice(-1 - ABOVE, -1).some((row) => plain(row.textContent).includes(typed.words))) return
        typed = null
        openScreen(page).catch(() => {})
    }
`
}

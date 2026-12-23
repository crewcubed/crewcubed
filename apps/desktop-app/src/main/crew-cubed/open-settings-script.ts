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

export function openSettingsScript(screen: SettingsScreen): string {
    return `(async () => {
    const PAGE = ${JSON.stringify(pageOf(screen))}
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
})()`
}

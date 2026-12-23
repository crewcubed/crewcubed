// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Opens one screen of the hosted page's Settings as a person would: its gear, then the entry, each found by
// Rerun's own text in the page's language. Answers whether it got there (docs/crew-cubed/designs/chief-setup-and-coach.md).
import { SETTINGS_SCREENS, type SettingsScreen } from '@rerun/contracts'

type Pack = { workspaceMenu: { settings: string }; settings: { entries: Record<string, { label: string }> } }
const packs = import.meta.glob<{ default: Pack }>('../../../../../packages/i18n/messages/*/layout.json', { eager: true })

const entryKey = (screen: SettingsScreen) => (screen === 'audit_log' ? 'auditLog' : screen)

// The screen a link of the service opens (`<service>/open/<screen>`), or null for any other link.
export function settingsScreenOf(url: string, service: string | null): SettingsScreen | null {
    if (!service) return null
    const named = SETTINGS_SCREENS.find((screen) => url === `${service}/open/${screen}`)
    return named ?? null
}

export function openSettingsScript(screen: SettingsScreen): string {
    const texts = Object.fromEntries(Object.entries(packs).map(([file, { default: pack }]) => [file.split('/').at(-2)!, { gear: pack.workspaceMenu.settings, entry: pack.settings.entries[entryKey(screen)]!.label }]))
    return `(async () => {
    const TEXTS = ${JSON.stringify(texts)}
    const lang = document.documentElement.lang
    const { gear, entry } = TEXTS[lang] ?? TEXTS[lang.split('-')[0]] ?? TEXTS.en
    // Our page script writes labels in Title Case.
    const same = (a, b) => (a ?? '').trim().toLowerCase() === b.trim().toLowerCase()
    const named = () => [...document.querySelectorAll('[role="dialog"] button')].find((button) => same(button.textContent, entry))
    const wait = async (find) => {
        for (let i = 0; i < 40; i++) {
            const found = find()
            if (found) return found
            await new Promise((done) => setTimeout(done, 50))
        }
        return null
    }
    if (!named()) {
        const opener = [...document.querySelectorAll('button[aria-label]')].filter((button) => !button.closest('[role="dialog"]') && same(button.getAttribute('aria-label'), gear)).at(-1)
        if (!opener) return false
        opener.click()
    }
    const button = await wait(named)
    button?.click()
    return !!button
})()`
}

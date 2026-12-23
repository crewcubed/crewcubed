// [CREW-CUBED] Chief's settings links (docs/crew-cubed/designs/chief-setup-and-coach.md).
// @vitest-environment jsdom
import { SETTINGS_SCREENS } from '@rerun/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { openSettingsScript, settingsScreenOf } from '../src/main/crew-cubed/open-settings-script'

const SERVICE = 'https://service.test'
const run = (script: string) => (0, eval)(script) as Promise<boolean>

// Settings as the hosted page draws it: a gear, then a dialog whose entries come first.
function page(lang: string, gear: string, entries: string[]) {
    document.documentElement.lang = lang
    document.body.innerHTML = `<button aria-label="${gear}" id="other"></button><footer><button aria-label="${gear}" id="gear"></button></footer>`
    const clicked = vi.fn()
    document.getElementById('gear')!.addEventListener('click', () =>
        setTimeout(() => {
            const dialog = document.createElement('div')
            dialog.setAttribute('role', 'dialog')
            for (const label of entries) {
                const button = document.createElement('button')
                button.textContent = label
                button.addEventListener('click', () => clicked(label))
                dialog.append(button)
            }
            document.body.append(dialog)
        }, 60),
    )
    return clicked
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe("Chief's settings links", () => {
    it('knows only its own links, whole', () => {
        for (const screen of SETTINGS_SCREENS) expect(settingsScreenOf(`${SERVICE}/open/${screen}`, SERVICE)).toBe(screen)
        for (const url of [`${SERVICE}/open/billing`, `${SERVICE}/open/members?x=1`, `${SERVICE}/s/members`, 'https://else.test/open/members', `${SERVICE}.else.test/open/members`]) expect(settingsScreenOf(url, SERVICE)).toBeNull()
        expect(settingsScreenOf(`${SERVICE}/open/members`, null)).toBeNull()
    })

    it('clicks the gear, then the entry, whatever its case', async () => {
        const clicked = page('en', 'Settings', ['General', 'Audit Log', 'Members'])
        expect(await run(openSettingsScript('audit_log'))).toBe(true)
        expect(clicked.mock.calls).toEqual([['Audit Log']])
        // Open already: no second dialog.
        expect(await run(openSettingsScript('members'))).toBe(true)
        expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
    })

    it("reads the page's language", async () => {
        const clicked = page('de', 'Einstellungen', ['Allgemein', 'Mitglieder'])
        expect(await run(openSettingsScript('members'))).toBe(true)
        expect(clicked).toHaveBeenCalledWith('Mitglieder')
    })

    it('says no when there is no gear, or no such entry', async () => {
        document.body.innerHTML = '<p>Sign in</p>'
        expect(await run(openSettingsScript('members'))).toBe(false)
        page('en', 'Settings', ['General'])
        expect(await run(openSettingsScript('usage'))).toBe(false)
    })
})

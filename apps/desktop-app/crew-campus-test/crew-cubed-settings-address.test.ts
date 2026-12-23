// [CREW-CUBED] Chief's settings links open Rerun's Settings by their address (src/main/crew-cubed/open-settings-script.ts).
// The daily canary fails here when Rerun changes what they stand on.
import { SETTINGS_SCREENS } from '@rerun/contracts'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const ui = (path: string) => readFileSync(new URL(`../../ui/${path}`, import.meta.url), 'utf8')

it('finds every screen, the address and the marker in the hosted page', () => {
    const pages = ui('lib/settings/panels.ts').split('SETTINGS_PAGES = [')[1]!.split(']')[0]!
    for (const screen of SETTINGS_SCREENS) expect(pages).toContain(`'${screen === 'notifications' ? 'coworker_notifications' : screen}'`)
    expect(ui('lib/settings/settings-link.ts')).toContain("SETTINGS_PARAM = 'settings'")
    expect(ui('components/layout/home/usePanelLinks.ts')).toContain('readSettingsLink(searchParams.get(SETTINGS_PARAM))')
    expect(ui('components/settings/SettingsView.tsx')).toContain("'data-settings-view': true")
})

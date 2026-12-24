// [CREW-CUBED] The menu's Licenses item opens the page that offers our source, and About no longer names Rerun.
import { LOCALES } from '@rerun/i18n'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Item = { id?: string; click?: () => void; submenu?: Item[] }
const electron = vi.hoisted(() => ({ about: vi.fn(), template: [] as unknown[] }))
vi.mock('electron', () => ({
    app: { setAboutPanelOptions: electron.about, getVersion: () => '1.2.3', getLocale: () => 'en', getPreferredSystemLanguages: () => ['en'] },
    Menu: { buildFromTemplate: (template: unknown[]) => (electron.template = template), setApplicationMenu: vi.fn() },
}))
vi.mock('../src/main/identity', () => ({ devToolsAllowed: () => false }))
vi.mock('../src/main/quick-ask', () => ({ quickAskMenuAccelerator: () => undefined }))
vi.mock('../src/main/crew-blocks/register', () => ({ crewBlocksMenuItems: () => [] }))
vi.mock('../src/main/messages', () => ({ brandName: () => 'Crew Cubed', shellLocale: () => 'en', t: (key: string) => key, underBrand: () => true }))

import { LICENSES_TEXT } from '../src/main/crew-cubed/licenses-text'
import { installMenu, type MenuActions } from '../src/main/menu'

describe('Licenses on the desktop', () => {
    const openLink = vi.fn()
    beforeEach(() => vi.clearAllMocks())

    it.each(['darwin', 'win32', 'linux'])('is in the menu once on %s, and opens our page', platform => {
        vi.stubGlobal('process', { ...process, platform })
        installMenu({ openLink } as unknown as MenuActions)
        vi.unstubAllGlobals()
        const items = (electron.template as Item[]).flatMap(menu => menu.submenu ?? []).filter(item => item.id === 'licenses')
        expect(items).toHaveLength(1)
        items[0].click?.()
        expect(openLink).toHaveBeenCalledWith('https://crewcubed.com/licenses')
        expect(JSON.stringify(electron.about.mock.calls)).not.toMatch(/rerun|agpl/i)
    })

    it('has its word in every language', () => {
        for (const locale of LOCALES) expect(LICENSES_TEXT[locale]).toBeTruthy()
    })
})

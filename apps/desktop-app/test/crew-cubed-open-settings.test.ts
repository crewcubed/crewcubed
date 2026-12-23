// [CREW-CUBED] Chief's settings links (docs/crew-cubed/designs/chief-setup-and-coach.md).
// @vitest-environment jsdom
import { SETTINGS_SCREENS } from '@rerun/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { openSettingsScript, settingsScreenOf } from '../src/main/crew-cubed/open-settings-script'

const SERVICE = 'https://service.test'
const run = (script: string) => (0, eval)(script) as Promise<boolean>

// Settings as the hosted page keeps them (Rerun's usePanelLinks and useSettingsUrl): its address opens them, only while
// they are closed; Back closes them; a page the person may not open gives way to another.
function hostedPage({ refused = [] as string[] } = {}) {
    const opened: string[] = []
    const current = () => new URL(location.href).searchParams.get('settings')
    const view = () => document.querySelector('[data-settings-view]')
    const real = history.pushState.bind(history)
    vi.spyOn(history, 'pushState').mockImplementation((state, title, href) => {
        real(state, title, href)
        setTimeout(() => {
            const page = current()
            if (!page || view()) return
            opened.push(page)
            const node = document.createElement('div')
            node.setAttribute('data-settings-view', 'true')
            document.body.append(node)
            if (refused.includes(page)) history.replaceState(null, '', '/?settings=general')
        }, 20)
    })
    const onPop = () => current() === null && view()?.remove()
    window.addEventListener('popstate', onPop)
    leave = () => window.removeEventListener('popstate', onPop)
    return opened
}
let leave = () => {}

afterEach(() => {
    leave()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
    history.replaceState(null, '', '/')
})

describe("Chief's settings links", () => {
    it('knows only its own links, whole', () => {
        for (const screen of SETTINGS_SCREENS) expect(settingsScreenOf(`${SERVICE}/open/${screen}`, SERVICE)).toBe(screen)
        for (const url of [`${SERVICE}/open/billing`, `${SERVICE}/open/members?x=1`, `${SERVICE}/s/members`, 'https://else.test/open/members', `${SERVICE}.else.test/open/members`]) expect(settingsScreenOf(url, SERVICE)).toBeNull()
        expect(settingsScreenOf(`${SERVICE}/open/members`, null)).toBeNull()
    })

    it('opens the screen by its address, and keeps the rest of the address', async () => {
        history.replaceState(null, '', '/?workspace=7')
        const opened = hostedPage()
        expect(await run(openSettingsScript('members'))).toBe(true)
        expect(location.search).toBe('?workspace=7&settings=members')
        expect(opened).toEqual(['members'])
    })

    it('moves from one screen to another, and stays on the one already open', async () => {
        const opened = hostedPage()
        await run(openSettingsScript('members'))
        expect(await run(openSettingsScript('notifications'))).toBe(true)
        expect(await run(openSettingsScript('notifications'))).toBe(true)
        expect(opened).toEqual(['members', 'coworker_notifications'])
        expect(document.querySelectorAll('[data-settings-view]')).toHaveLength(1)
    })

    it('says no where the page has no Settings, and leaves its address alone', async () => {
        history.replaceState(null, '', '/auth?next=1')
        expect(await run(openSettingsScript('members'))).toBe(false)
        expect(location.pathname + location.search).toBe('/auth?next=1')
    }, 10_000)

    it('says no to a screen the person may not open', async () => {
        hostedPage({ refused: ['audit_log'] })
        expect(await run(openSettingsScript('audit_log'))).toBe(false)
    })
})

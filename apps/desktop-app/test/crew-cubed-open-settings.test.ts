// [CREW-CUBED] Chief's settings links (docs/crew-cubed/designs/chief-setup-and-coach.md).
// @vitest-environment jsdom
import { SETTINGS_SCREENS } from '@rerun/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { openAskedScreenScript, openSettingsScript, settingsScreenOf } from '../src/main/crew-cubed/open-settings-script'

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

describe('a screen the person asked for', () => {
    const page = () => {
        const api = new Function('soon', `${openAskedScreenScript()}; return openAskedScreen`)(() => {}) as () => void
        ;(window as unknown as { __crewCubedSettingsLinks: (origin: string) => void }).__crewCubedSettingsLinks(SERVICE)
        document.body.innerHTML = '<div id="chat"></div><textarea></textarea>'
        return api
    }
    const type = (text: string) => {
        const field = document.querySelector('textarea')!
        field.value = text
        field.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const say = (id: string, html: string) => document.querySelector('#chat')!.insertAdjacentHTML('beforeend', `<div data-message-id="${id}">${html}</div>`)
    const link = (href = `${SERVICE}/open/members`) => `Here you go: <a href="${href}">Members</a>`
    const settled = () => new Promise((next) => setTimeout(next, 400))

    it('opens by itself, once, when Chief answers with its link', async () => {
        const opened = hostedPage()
        const look = page()
        type('Open the members screen, please!')
        say('1', 'Open the members screen, please! 2:14 PM')
        type('')
        look()
        say('2', link())
        look()
        look()
        await settled()
        expect(opened).toEqual(['members'])
        history.replaceState(null, '', '/')
        window.dispatchEvent(new PopStateEvent('popstate'))
        look()
        await settled()
        expect(opened).toEqual(['members'])
    })

    it('stays closed for an old link, for one nobody asked for here, and for any other link', async () => {
        const opened = hostedPage()
        const cases: [string, () => void][] = [
            ['an old chat', () => { say('1', 'Open the members screen'); say('2', link()) }],
            ['a link there before', () => { say('1', 'members screen'); say('2', link()); type('members screen') }],
            ['a draft not sent', () => { say('1', 'members screen'); type('members screen'); say('2', link()) }],
            ['another chat', () => { say('0', 'Hi'); type('members screen'); type(''); history.replaceState(null, '', '/?chat=2'); document.querySelector('#chat')!.innerHTML = ''; say('1', 'members screen'); say('2', link()) }],
            ['words typed in another chat', () => { type('What is the weather'); say('1', 'Hello'); say('2', link()) }],
            ['another address', () => { type('members screen'); say('1', 'members screen'); say('2', link('https://else.test/open/members')) }],
            ['another page of ours', () => { type('members screen'); say('1', 'members screen'); say('2', link(`${SERVICE}/open/billing`)) }],
            ['a link further up', () => { type('members screen'); say('1', 'members screen'); say('2', link()); say('3', 'Anything else?') }],
        ]
        for (const [name, act] of cases) {
            const look = page()
            act()
            look()
            await settled()
            expect(opened, name).toEqual([])
        }
    })
})

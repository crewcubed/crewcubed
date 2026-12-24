// [CREW-CUBED] Year in Review: only the profile's Watch opens it, with our words and without the hub's sharing
// (Jason, 2026-12-19 and 2026-12-23).
// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rewindScript, SHARE_CARD_HOST } from '../src/main/crew-cubed/rewind-script'

const start = () => (new Function(`${rewindScript()}; return drawRewind`)() as () => void)()
const script = () => new Function(`${rewindScript()}; return drawRewind`)() as () => void
const STORY =
    '<div role="dialog" id="story"><h2 id="label">Your 2026 Rewind</h2><div role="region" aria-roledescription="story" style="--rw-ink: #fff">' +
    '<p id="mvp">Coworker of the year</p><p id="team">15 coworkers on the team</p><p id="persona">The Conductor</p>' +
    '<div><button data-rewind-control id="sound"></button><button data-rewind-control id="close"></button></div>' +
    '<div><button data-rewind-control id="download">Download</button><button data-rewind-control id="copy">Copy link</button><button data-rewind-control id="share">Share</button>' +
    '<span><button data-rewind-control id="stop">Stop sharing</button></span></div></div></div>'
const banner = (style: string) =>
    `<div role="dialog" id="account"><div id="banner" style="${style}"><span aria-hidden>2026</span><div><span id="until">Rewind 2026 · until Jan 31</span></div><button id="watch"><i id="icon"></i>Watch</button></div></div>`
const at = (id: string) => document.getElementById(id)!

beforeEach(() => { document.body.innerHTML = '' })

describe('Year in Review', () => {
    it('hides the corner card and the menu entry, and nothing else', () => {
        document.body.innerHTML =
            '<div id="card"><div><button><span style="--rw-ink: #fff">2026</span></button></div></div>' +
            '<div role="menu"><div role="menuitem" id="rewind">Rewind 2026</div><div role="menuitem" id="settings">Settings</div></div>' +
            '<div id="other"><div><button><span>Hi</span></button></div></div>'
        start()
        expect(at('card').style.display).toBe('none')
        expect(at('rewind').style.display).toBe('none')
        expect(at('settings').style.display).toBe('')
        expect(at('other').style.display).toBe('')
    })

    it('hides the story the hub opens by itself and closes it once, with its own Escape key', () => {
        document.body.innerHTML = STORY
        const escapes = vi.fn()
        window.addEventListener('keydown', event => event.key === 'Escape' && escapes())
        const draw = script()
        draw()
        draw()
        expect(at('story').style.visibility).toBe('hidden')
        expect(escapes).toHaveBeenCalledTimes(1)
    })

    it.each(['--rw-ink: #fff', '--deep-band: #0e005a', ''])('opens from Watch however the banner is styled (%s), in our words, without the hub sharing it', style => {
        document.body.innerHTML = banner(style)
        const draw = script()
        draw()
        expect(at('until').textContent).toBe('2026 · Until Jan 31')
        at('icon').dispatchEvent(new MouseEvent('click', { bubbles: true }))
        document.body.insertAdjacentHTML('beforeend', STORY)
        draw()
        draw()
        expect(at('story').style.visibility).toBe('')
        expect(at('label').textContent).toBe('Your 2026 in Review')
        expect(at('mvp').textContent).toBe('Crew Member of the Year')
        expect(at('team').textContent).toBe('15 Crew Members on the Team')
        expect(at('persona').textContent).toBe('The Conductor')
        for (const id of ['download', 'copy', 'share']) expect(at(id).style.display).toBe('none')
        for (const id of ['sound', 'close', 'stop']) expect(at(id).style.display).toBe('')

        at('story').remove()
        document.body.insertAdjacentHTML('beforeend', STORY)
        draw()
        expect(at('story').style.visibility).toBe('hidden')
    })

    it('keeps the story closed after a click elsewhere, or long after a click in the account screen', () => {
        document.body.innerHTML = '<button id="chat">Chat</button>' + banner('')
        const draw = script()
        at('chat').click()
        document.body.insertAdjacentHTML('beforeend', STORY)
        draw()
        expect(at('story').style.visibility).toBe('hidden')
        at('story').remove()
        at('watch').click()
        vi.useFakeTimers({ now: Date.now() + 60_000 })
        document.body.insertAdjacentHTML('beforeend', STORY)
        draw()
        vi.useRealTimers()
        expect(at('story').style.visibility).toBe('hidden')
    })

    it("puts our website on the card of the year, in place of the app's address", () => {
        document.body.innerHTML = `<figure><span id="host">${location.host}</span><span id="name">Ann</span></figure><span id="outside">${location.host}</span>`
        start()
        expect(at('host').textContent).toBe(SHARE_CARD_HOST)
        expect(at('name').textContent).toBe('Ann')
        expect(at('outside').textContent).toBe(location.host)
    })
})

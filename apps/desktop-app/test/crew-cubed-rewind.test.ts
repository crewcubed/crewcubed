// [CREW-CUBED] Crew Cubed has no Rewind: its card, its menu entry and its story are hidden (Jason, 2026-12-19).
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { rewindScript } from '../src/main/crew-cubed/rewind-script'

const draw = () => (new Function(`${rewindScript()}; return drawRewind`)() as () => void)()

describe('Rewind', () => {
    it('hides the corner card and the menu entry, and nothing else', () => {
        document.body.innerHTML =
            '<div id="card"><div><button><span style="--rw-ink: #fff">2026</span></button></div></div>' +
            '<div role="menu"><div role="menuitem" id="rewind">Rewind 2026</div><div role="menuitem" id="settings">Settings</div></div>' +
            '<div id="other"><div><button><span>Hi</span></button></div></div>'
        draw()
        draw()
        expect(document.getElementById('card')!.style.display).toBe('none')
        expect(document.getElementById('rewind')!.style.display).toBe('none')
        expect(document.getElementById('settings')!.style.display).toBe('')
        expect(document.getElementById('other')!.style.display).toBe('')
    })

    it('hides the story the hub opens and closes it once, with its own Escape key', () => {
        document.body.innerHTML = '<div role="dialog" id="story"><div role="region" aria-roledescription="story"></div></div><div role="dialog" id="plain"></div>'
        const escapes = vi.fn()
        window.addEventListener('keydown', event => event.key === 'Escape' && escapes())
        draw()
        draw()
        expect(document.getElementById('story')!.style.visibility).toBe('hidden')
        expect(document.getElementById('plain')!.style.visibility).toBe('')
        expect(escapes).toHaveBeenCalledTimes(1)
    })
})

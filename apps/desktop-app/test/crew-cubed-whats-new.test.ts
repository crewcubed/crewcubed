// [CREW-CUBED] The hub's "What's new" dialog never names Rerun nor links to its changelog (Jason, 2026-12-17).
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { whatsNewScript } from '../src/main/crew-cubed/whats-new-script'

describe("What's new", () => {
    it('says Crew Cubed and hides the link to the changelog, in that dialog only', () => {
        document.body.innerHTML =
            '<p id="chat">I used Rerun before</p>' +
            '<div role="dialog"><p id="text">Runs on the plan cost no Rerun credit.</p><a id="all" href="https://rerun.build/changelog">See all updates</a></div>' +
            '<div role="dialog"><p id="other">Rerun</p></div>'
        const draw = new Function(`${whatsNewScript()}; return drawWhatsNew`)() as () => void
        draw()
        draw()
        expect(document.getElementById('text')!.textContent).toBe('Runs on the plan cost no Crew Cubed credit.')
        expect(document.getElementById('all')!.style.display).toBe('none')
        expect(document.getElementById('chat')!.textContent).toBe('I used Rerun before')
        expect(document.getElementById('other')!.textContent).toBe('Rerun')
    })
})

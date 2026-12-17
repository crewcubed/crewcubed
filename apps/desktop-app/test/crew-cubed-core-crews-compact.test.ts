// [CREW-CUBED] A narrow template library has a Core Crew button too (Jason, 2026-12-17).
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { coreCrewsNavScript } from '../src/main/crew-cubed/core-crews-nav-script'

describe('Core Crew in a narrow library', () => {
    it('adds one button, first in the row of modes, that shows the Core Crews, and calls the templates Specialists', () => {
        document.body.innerHTML =
            '<div role="dialog"><input type="search" />' +
            '<div class="grid grid-cols-2"><button aria-pressed="true" class="bg-foreground/[0.09] text-foreground"><span>Crew Members</span><span>215</span></button>' +
            '<button aria-pressed="false" class="text-muted-foreground"><span>Use Cases</span><span>618</span></button></div>' +
            '<h2>215 Crew Members</h2><p>Your Crew Members work here</p>' +
            '<nav><button aria-current="page"><svg></svg><span>Discover</span></button></nav></div>'
        window.requestAnimationFrame = (run) => (run(0), 0)
        const draw = new Function(`${coreCrewsNavScript()}; return drawCoreCrewsNav`)() as () => void
        draw()
        draw()
        const row = document.querySelector('.grid')!
        expect(row.children[1].textContent).toBe('Specialists215')
        expect(document.querySelector('h2')!.textContent).toBe('215 Specialists')
        expect(document.querySelector('p')!.textContent).toBe('Your Crew Members work here')
        const added = row.querySelectorAll('[data-crew-cubed-core-crews]')
        expect(added).toHaveLength(1)
        expect(row.firstElementChild).toBe(added[0])
        expect(added[0].textContent).toBe('Core Crew')
        expect(added[0].getAttribute('aria-pressed')).toBe('false')
        ;(added[0] as HTMLElement).click()
        expect((document.querySelector('input') as HTMLInputElement).value).toBe('Core Crew')
        draw()
        expect(added[0].getAttribute('aria-pressed')).toBe('true')
        expect(row.children[1].classList.contains('bg-foreground/[0.09]')).toBe(false)
        ;(row.children[2] as HTMLElement).click()
        expect((document.querySelector('input') as HTMLInputElement).value).toBe('')
    })
})

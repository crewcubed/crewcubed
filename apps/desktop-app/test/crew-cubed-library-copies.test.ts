// [CREW-CUBED] Rerun's original of a template we copied (docs/crew-cubed/own-library.md) is hidden in the
// hosted library, wherever it shows: its card and the rows of its use cases. Our copy and other templates stay.
import { describe, expect, it, vi } from 'vitest'
import { templateCardsScript } from '../src/main/crew-cubed/template-cards-script'

vi.mock('@rerun/contracts', async () => ({ ...(await vi.importActual<object>('@rerun/contracts')), LIBRARY_COPIES: { 'our-copy-id': 'executive-assistant' } }))

type FakeNode = { dataset: Record<string, string>; style: { display: string }; [fiber: string]: unknown }

const node = (props: object): FakeNode => ({ dataset: {}, style: { display: '' }, '__reactFiber$x': { memoizedProps: {}, return: { memoizedProps: props, return: null } } })

function run(nodes: FakeNode[]) {
    const document = { querySelectorAll: () => nodes }
    const hide = new Function('window', 'document', `${templateCardsScript()}\nreturn hideCopiedOriginals`)({}, document) as () => void
    hide()
    return hide
}

describe("hiding Rerun's originals of our copies", () => {
    it("hides the original's card and use case rows, never our copy nor another template", () => {
        const original = node({ template: { slug: 'executive-assistant' } })
        const useCase = node({ useCase: { template: { slug: 'executive-assistant' } } })
        const ours = node({ template: { slug: 'executive-assistant-k3x9' } })
        const other = node({ template: { slug: 'hr-manager' } })
        const plain = node({})
        run([original, useCase, ours, other, plain])
        expect([original, useCase, ours, other, plain].map(entry => entry.style.display)).toEqual(['none', 'none', '', '', ''])
    })

    it('shows a button again once React reuses it for another template', () => {
        const reused = node({ template: { slug: 'executive-assistant' } })
        const hide = run([reused])
        expect(reused.style.display).toBe('none')
        ;(reused['__reactFiber$x'] as { return: { memoizedProps: object } }).return.memoizedProps = { template: { slug: 'hr-manager' } }
        hide()
        expect(reused.style.display).toBe('')
    })
})

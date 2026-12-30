// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OTHER_WORKSPACE_ROW_ATTRIBUTE, otherWorkspaceRowScript } from '../src/main/crew-cubed/other-workspace-row-script'
import type { OtherWorkspaceRow } from '../src/shared/crew-shell/channels'

const ROW = `[${OTHER_WORKSPACE_ROW_ATTRIBUTE}]`
const fiberOf = (node: Element) => (node as unknown as { fiber?: unknown }).fiber ?? null

async function draw(row: OtherWorkspaceRow | null, { props = { managed: true, onCreate: () => {} } as object, known = [7] } = {}) {
    document.body.innerHTML = '<div role="menu"><div>owner@acme.test</div><div role="menuitem" class="gap-2"><img><span>Acme</span></div><div role="menuitem">New workspace</div></div>'
    const session = { memoizedProps: { value: { workspaces: known.map(id => ({ id })) } }, return: null }
    for (const item of document.querySelectorAll('[role="menuitem"]')) Object.assign(item, { fiber: { memoizedProps: {}, return: { memoizedProps: props, return: session } } })
    const useOtherWorkspace = vi.fn()
    Object.assign(window, { crewCubedPage: { otherWorkspace: async () => row, useOtherWorkspace } })
    const drawNow = new Function('fiberOf', 'soon', `${otherWorkspaceRowScript()}; return drawOtherWorkspace`)(fiberOf, () => {}) as () => void
    drawNow()
    await Promise.resolve()
    drawNow()
    drawNow()
    return { useOtherWorkspace, rows: [...document.querySelectorAll<HTMLElement>(ROW)] }
}

afterEach(() => vi.useRealTimers())

describe("the plan's other workspace under the list of workspaces", () => {
    it('adds one row after the workspaces, with its tag, that turns it on', async () => {
        const { rows, useOtherWorkspace } = await draw({ label: 'Add Personal', tag: 'Free Upgrade', enabled: true })
        expect(rows).toHaveLength(1)
        expect([...rows[0]!.querySelectorAll('span')].map(span => span.textContent)).toEqual(['Add Personal', 'Free Upgrade'])
        expect(rows[0]!.previousElementSibling?.textContent).toBe('Acme')
        expect(rows[0]!.nextElementSibling?.textContent).toBe('New workspace')
        rows[0]!.click()
        expect(useOtherWorkspace).toHaveBeenCalledOnce()
    })

    it('takes no click while it is being made', async () => {
        const { rows, useOtherWorkspace } = await draw({ label: 'Setting Up Personal…', tag: null, enabled: false })
        expect(rows[0]!.getAttribute('aria-disabled')).toBe('true')
        rows[0]!.click()
        expect(useOtherWorkspace).not.toHaveBeenCalled()
    })

    it('opens a made one until the list has it', async () => {
        const made = { label: 'Open Personal', tag: 'New', enabled: true, opens: 9 }
        expect((await draw(made)).rows).toHaveLength(1)
        expect((await draw(made, { known: [7, 9] })).rows).toHaveLength(0)
    })

    it('draws nothing when there is nothing to add, nor in another menu', async () => {
        expect((await draw(null)).rows).toHaveLength(0)
        expect((await draw({ label: 'Add Personal', tag: null, enabled: true }, { props: { onOpen: () => {} } })).rows).toHaveLength(0)
    })
})

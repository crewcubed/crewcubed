// [CREW-CUBED] The hub's + menu makes a Dept. too (Jason, 2026-12-17).
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { homeWordsScript } from '../src/main/crew-cubed/home-words-script'
import { NEW_DEPT_ITEM_ATTRIBUTE, newDeptMenuScript } from '../src/main/crew-cubed/new-dept-menu-script'

function setUp(menu: string, withStore = true) {
    document.body.innerHTML = `<main><div></div></main><div role="menu">${menu}</div>`
    const setNewBoxOpen = vi.fn()
    const store = { memoizedState: { memoizedState: withStore ? { setNewBoxOpen } : { other: 1 }, next: null }, child: null, sibling: null, return: null }
    const root = { memoizedState: null, child: store, sibling: null, return: null }
    ;(document.querySelector('main') as unknown as Record<string, unknown>)['__reactFiber$test'] = { memoizedState: null, child: null, sibling: null, return: root }
    const draw = new Function(`${homeWordsScript()}; ${newDeptMenuScript()}; return drawNewDeptItem`)() as () => void
    draw()
    draw()
    return setNewBoxOpen
}

const item = (text: string) => `<div role="menuitem" class="gap-2"><svg><circle/></svg>${text}</div>`

describe('New Dept. in the + menu', () => {
    it('adds one item after New Crew Member that opens the New Dept. screen', () => {
        const open = setUp(item('New Crew Member') + item('Template'))
        const added = document.querySelectorAll(`[${NEW_DEPT_ITEM_ATTRIBUTE}]`)
        expect(added).toHaveLength(1)
        expect(added[0].textContent).toBe('New Dept.')
        expect(added[0].previousElementSibling?.textContent).toBe('New Crew Member')
        expect(added[0].className).toBe('gap-2')
        ;(added[0] as HTMLElement).click()
        expect(open).toHaveBeenCalledWith(true)
    })

    it('leaves other menus, a menu that already makes one, and a page without the store alone', () => {
        setUp(item('Open') + item('Unpin'))
        expect(document.querySelector(`[${NEW_DEPT_ITEM_ATTRIBUTE}]`)).toBeNull()
        setUp(item('New coworker') + item('New Box'))
        expect(document.querySelector(`[${NEW_DEPT_ITEM_ATTRIBUTE}]`)).toBeNull()
        setUp(item('New Crew Member'), false)
        expect(document.querySelector(`[${NEW_DEPT_ITEM_ATTRIBUTE}]`)).toBeNull()
    })
})

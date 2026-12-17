// [CREW-CUBED] New Dept. in the + menu. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The hub's + menu offers a new coworker and a template, and keeps New Box for a button of its sidebar.
// Jason, 2026-12-17: the + menu makes a Dept. too, as the phone's does. The item is added to the open menu,
// and opens the hub's own New Box screen through the page's dialogs store: the one object of the page's
// React tree whose state carries `setNewBoxOpen`. Runs inside hostedPageScript's function after
// newDeptScript (it uses BUILDING_ICON's markup through NEW_DEPT_ICON); drawNewDeptItem() is called on
// every update.
import { BUILDING_ICON, NEW_DEPT_LABELS } from './new-dept-script'

export const NEW_DEPT_ITEM_ATTRIBUTE = 'data-crew-cubed-new-dept'
// What the hub's own item reads, before and after the page script renames it.
export const NEW_MEMBER_LABELS = ['New coworker', 'New Crew Member']
export const NEW_DEPT_ITEM_LABEL = 'New Dept.'
export const STORE_SEARCH_LIMIT = 20000

export function newDeptMenuScript(): string {
    return `
    let openNewBox = null

    function findOpenNewBox() {
        if (openNewBox) return openNewBox
        const anchor = document.querySelector('main, body > div')
        const key = anchor && Object.keys(anchor).find((name) => name.startsWith('__reactFiber$'))
        let top = key ? anchor[key] : null
        while (top?.return) top = top.return
        const waiting = top ? [top] : []
        for (let seen = 0; waiting.length && seen < ${STORE_SEARCH_LIMIT}; seen++) {
            const fiber = waiting.pop()
            for (let hook = fiber.memoizedState, depth = 0; hook && typeof hook === 'object' && depth < 40; hook = hook.next, depth++) {
                const state = hook.memoizedState
                if (state && typeof state === 'object' && typeof state.setNewBoxOpen === 'function') {
                    openNewBox = () => state.setNewBoxOpen(true)
                    return openNewBox
                }
            }
            if (fiber.sibling) waiting.push(fiber.sibling)
            if (fiber.child) waiting.push(fiber.child)
        }
        return null
    }

    function drawNewDeptItem() {
        for (const menu of document.querySelectorAll('[role="menu"]')) {
            if (menu.querySelector('[${NEW_DEPT_ITEM_ATTRIBUTE}]')) continue
            const items = [...menu.querySelectorAll('[role="menuitem"]')]
            const member = items.find((item) => ${JSON.stringify(NEW_MEMBER_LABELS)}.includes(item.textContent.trim()))
            if (!member || items.some((item) => ${JSON.stringify(NEW_DEPT_LABELS)}.includes(item.textContent.trim()))) continue
            if (!findOpenNewBox()) continue
            const item = member.cloneNode(true)
            item.setAttribute('${NEW_DEPT_ITEM_ATTRIBUTE}', '1')
            item.removeAttribute('data-highlighted')
            item.removeAttribute('id')
            for (const node of [...item.childNodes]) if (node.nodeType === Node.TEXT_NODE) node.remove()
            const icon = item.querySelector('svg')
            if (icon) {
                icon.innerHTML = ${JSON.stringify(BUILDING_ICON)}
                icon.dataset.crewCubedBuilding = '1'
            }
            item.append(${JSON.stringify(NEW_DEPT_ITEM_LABEL)})
            item.addEventListener('pointerenter', () => item.setAttribute('data-highlighted', ''))
            item.addEventListener('pointerleave', () => item.removeAttribute('data-highlighted'))
            const run = (event) => {
                event.preventDefault()
                event.stopPropagation()
                menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
                findOpenNewBox()?.()
            }
            item.addEventListener('click', run)
            item.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') run(event) })
            member.after(item)
        }
    }
`
}

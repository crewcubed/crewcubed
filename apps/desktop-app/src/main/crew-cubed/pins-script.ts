import { blocksStrings } from '../../shared/crew-blocks/strings'

// Round pinned faces like the phone's: a muted disc, a thin ring around the cube, the name below. Drawn with
// the theme's own variables, over RECENT_LIST_CSS (whose row the circle reuses for click and menus).
export const PINS_CSS = [
    '[data-crew-cubed-pinned-row] { display: none }',
    '#crew-cubed-pins { margin-bottom: 6px; padding-bottom: 6px; border-bottom: 1px solid var(--border) }',
    '.crew-cubed-pins-label { padding: 4px 8px; font-size: 12px; font-weight: 500; color: var(--muted-foreground) }',
    '.crew-cubed-pin-circles { display: flex; flex-wrap: wrap; gap: 2px; padding: 0 2px }',
    '.crew-cubed-pin { position: relative; width: 64px }',
    '.crew-cubed-pin[draggable="true"] { cursor: grab }',
    '.crew-cubed-pin.crew-cubed-dragging { opacity: 0.4 }',
    '.crew-cubed-pin.crew-cubed-drop-before::before, .crew-cubed-pin.crew-cubed-drop-after::after { content: ""; position: absolute; top: 10px; height: 52px; width: 2px; border-radius: 1px; background: var(--ring) }',
    '.crew-cubed-pin.crew-cubed-drop-before::before { left: -2px }',
    '.crew-cubed-pin.crew-cubed-drop-after::after { right: -2px }',
    '#crew-cubed-pins .crew-cubed-recent-row { flex-direction: column; justify-content: flex-start; height: auto; gap: 6px; padding: 8px 2px 6px; text-align: center }',
    '#crew-cubed-pins .crew-cubed-recent-face { box-sizing: border-box; width: 52px; height: 52px; padding: 8px; border-radius: 50%; background: var(--muted); box-shadow: inset 0 0 0 4px var(--muted), inset 0 0 0 5px var(--border) }',
    '#crew-cubed-pins span.crew-cubed-recent-face { display: block }',
    // [CREW-CUBED] Pinned Chief keeps his star on the disc's corner, not the cell's.
    '#crew-cubed-pins .crew-cubed-face-wrap { align-self: center }',
    '#crew-cubed-pins .crew-cubed-chief-badge { top: 0; right: 2px; width: 18px; height: 18px; font-size: 12px; line-height: 18px }',
    '#crew-cubed-pins .crew-cubed-recent-name { flex: none; width: 100%; font-size: 12px; color: var(--muted-foreground) }',
    '.crew-cubed-unpin { position: absolute; top: 4px; right: 4px; display: flex; width: 20px; height: 20px; align-items: center; justify-content: center; border-radius: 50%; border: 1px solid var(--border); background: var(--background); color: var(--muted-foreground); font-size: 13px; line-height: 1; opacity: 0 }',
    '.crew-cubed-pin:hover .crew-cubed-unpin, .crew-cubed-pin:focus-within .crew-cubed-unpin { opacity: 1 }',
    '.crew-cubed-unpin:hover { color: var(--foreground) }',
    '@media (hover: none) { .crew-cubed-unpin { opacity: 1 } }',
].join(' ')

// [CREW-CUBED] Pins that follow the person on the Conversation list (docs/crew-cubed/conversation-order.md,
// step 4): a pinned strip at the top of the wide list in both Recent and Dept., Chief first, which the
// person reorders by dragging (or Alt with the arrows) and unpins from; and Pin to Top / Unpin added to
// the page's own row menus. The main process keeps the pins (desktop-pins.ts) and sends what to draw.
// Runs inside hostedPageScript's function, after recentListScript: it reads wideList, propOf,
// openRowMenu, recentRow's classes and cubePictures from there.
export function pinsScript(): string {
    const strings = blocksStrings('en')
    return `
    const PINS_ID = 'crew-cubed-pins'
    const PIN_ITEM = 'data-crew-cubed-pin-item'
    const PINNED_LABEL = ${JSON.stringify(strings.pinned)}
    const PIN_TO_TOP = ${JSON.stringify(strings.pinToTop)}
    const UNPIN = ${JSON.stringify(strings.faceMenuUnpin)}
    const UNPIN_NAMED = ${JSON.stringify(strings.unpinNamed)}
    const PINS_REORDER = ${JSON.stringify(strings.pinsReorder)}
    const PIN_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" class="size-4" aria-hidden="true"><path d="M6.75 2.75h4.5l-.75 4.5 2.75 2.25v1.25h-8.5V9.5L7.5 7.25z M9 10.75v4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    let pinsData = null
    let pinsKey = ''
    let menuAgent = null
    let refocusPin = null
    window.__crewCubedPins = (payload) => {
        pinsData = payload && typeof payload.workspace === 'string' && Array.isArray(payload.rows) ? payload : null
        soon()
    }

    const pinnedIds = () => (pinsData?.rows ?? []).filter((row) => !row.chief).map((row) => row.id)

    // Whoever the strip shows (Chief included) leaves the lists below it, as on the phone (withPinned;
    // Jason, 2026-12-16). Only while the strip is drawn: no strip, nobody is left out.
    function inPinnedStrip() {
        if (!document.getElementById(PINS_ID)) return new Set()
        return new Set((pinsData?.rows ?? []).map((row) => row.id))
    }

    const PINNED_ROW = 'data-crew-cubed-pinned-row'
    function hidePinnedPageRows() {
        const pinned = inPinnedStrip()
        for (const trigger of document.querySelectorAll('aside > nav section [data-slot="context-menu-trigger"]')) {
            const row = trigger.closest('li') ?? trigger
            const hide = pinned.has(propOf(trigger, 'agent')?.id)
            if (hide !== row.hasAttribute(PINNED_ROW)) row.toggleAttribute(PINNED_ROW, hide)
        }
        // A Dept. whose every member is pinned would be left as an empty heading.
        for (const dept of document.querySelectorAll('aside > nav section')) {
            const members = propOf(dept, 'section')?.members ?? []
            const hide = members.length > 0 && members.every((member) => pinned.has(member.id))
            if (hide !== dept.hasAttribute(PINNED_ROW)) dept.toggleAttribute(PINNED_ROW, hide)
        }
    }

    function movePin(id, offset) {
        const ids = pinnedIds()
        const from = ids.indexOf(id)
        const to = from + offset
        if (from < 0 || to < 0 || to >= ids.length) return
        ids.splice(to, 0, ids.splice(from, 1)[0])
        refocusPin = id
        window.crewCubedPage?.orderPins?.(ids)
    }

    function dropPin(id, targetId, after) {
        const ids = pinnedIds().filter((pin) => pin !== id)
        const at = ids.indexOf(targetId)
        if (at < 0) return
        ids.splice(after ? at + 1 : at, 0, id)
        window.crewCubedPage?.orderPins?.(ids)
    }

    function clearDropMarks() {
        for (const node of document.querySelectorAll('.crew-cubed-drop-before, .crew-cubed-drop-after, .crew-cubed-dragging')) node.classList.remove('crew-cubed-drop-before', 'crew-cubed-drop-after', 'crew-cubed-dragging')
    }

    function pinRow(row) {
        const item = document.createElement('div')
        item.setAttribute('role', 'listitem')
        item.className = 'crew-cubed-pin'
        item.dataset.crewCubedPin = row.id
        const button = recentRow({ id: row.id, name: row.name, cube: row.cube, picture: row.picture, chief: row.chief, pending: 0, age: '' })
        item.appendChild(button)
        button.title = row.name
        if (row.chief) return item
        button.title = row.name + '. ' + PINS_REORDER
        button.addEventListener('keydown', (event) => {
            const offset = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key]
            if (!event.altKey || !offset) return
            event.preventDefault()
            movePin(row.id, offset)
        })
        const unpin = document.createElement('button')
        unpin.type = 'button'
        unpin.className = 'crew-cubed-unpin'
        unpin.setAttribute('aria-label', UNPIN_NAMED.replace('{name}', row.name))
        unpin.textContent = '×'
        unpin.addEventListener('click', () => window.crewCubedPage?.unpin?.(row.id))
        item.appendChild(unpin)
        item.draggable = true
        item.addEventListener('dragstart', (event) => {
            event.dataTransfer?.setData('application/x-crew-cubed-pin', row.id)
            if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
            item.classList.add('crew-cubed-dragging')
        })
        item.addEventListener('dragend', clearDropMarks)
        item.addEventListener('dragover', (event) => {
            if (!event.dataTransfer?.types.includes('application/x-crew-cubed-pin')) return
            event.preventDefault()
            const box = item.getBoundingClientRect()
            const after = event.clientX > box.left + box.width / 2
            item.classList.toggle('crew-cubed-drop-after', after)
            item.classList.toggle('crew-cubed-drop-before', !after)
        })
        item.addEventListener('dragleave', () => item.classList.remove('crew-cubed-drop-before', 'crew-cubed-drop-after'))
        item.addEventListener('drop', (event) => {
            const id = event.dataTransfer?.getData('application/x-crew-cubed-pin')
            const after = item.classList.contains('crew-cubed-drop-after')
            clearDropMarks()
            if (!id || id === row.id) return
            event.preventDefault()
            dropPin(id, row.id, after)
        })
        return item
    }

    function drawPins() {
        const list = pinsData?.ready && pinsData.rows.length && window.crewCubedPage?.pin ? wideList() : null
        const existing = document.getElementById(PINS_ID)
        if (!list) { existing?.remove(); pinsKey = ''; return }
        const key = JSON.stringify(pinsData.rows) + '|' + (cubePictures ? cubePictures.length : 0) + '|' + !!chiefPicture
        if (key === pinsKey && existing?.parentElement === list.holder && list.holder.firstElementChild === existing) return
        existing?.remove()
        const strip = document.createElement('div')
        strip.id = PINS_ID
        const label = document.createElement('div')
        label.className = 'crew-cubed-pins-label'
        label.id = PINS_ID + '-label'
        label.textContent = PINNED_LABEL
        const rows = document.createElement('div')
        rows.setAttribute('role', 'list')
        rows.setAttribute('aria-labelledby', label.id)
        rows.className = 'crew-cubed-pin-circles'
        for (const row of pinsData.rows) rows.appendChild(pinRow(row))
        strip.append(label, rows)
        list.holder.prepend(strip)
        pinsKey = key
        if (refocusPin) {
            strip.querySelector('[data-crew-cubed-pin="' + CSS.escape(refocusPin) + '"] button')?.focus()
            refocusPin = null
        }
    }

    // Which Crew Member the page's menu about to open is for: its right click, or its "More" button.
    document.addEventListener('contextmenu', (event) => {
        const row = event.target?.closest?.('[data-slot="context-menu-trigger"]')
        menuAgent = row ? propOf(row, 'agent')?.id ?? null : null
    }, true)
    const agentOfMore = (more) => {
        const row = more.closest('[data-slot="context-menu-trigger"]')
        return row ? propOf(row, 'agent')?.id ?? null : null
    }
    document.addEventListener('pointerdown', (event) => {
        const more = event.target?.closest?.('[aria-label^="More for "]')
        if (more) menuAgent = agentOfMore(more)
    }, true)
    document.addEventListener('keydown', (event) => {
        const more = event.target?.closest?.('[aria-label^="More for "]')
        if (more && (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown')) menuAgent = agentOfMore(more)
    }, true)

    // Pin to Top or Unpin, after the menu's first group (New Conversation, Crew Member Card).
    function addPinItem() {
        if (!pinsData?.ready || !menuAgent || !window.crewCubedPage?.pin) return
        const chief = pinsData.rows.find((row) => row.chief)
        if (menuAgent === chief?.id || menuAgent === 'foreman' || menuAgent === 'chief-of-staff') return
        const menus = [...document.querySelectorAll('[data-slot="context-menu-content"][data-state="open"], [data-slot="dropdown-menu-content"][data-state="open"]')]
        if (!menus.length) { menuAgent = null; return }
        for (const menu of menus) {
            if (menu.querySelector('[' + PIN_ITEM + ']')) continue
            const trigger = menu.dataset.slot === 'dropdown-menu-content' ? document.getElementById(menu.getAttribute('aria-labelledby') ?? '') : null
            if (trigger && agentOfMore(trigger) !== menuAgent) continue
            if (menu.dataset.slot === 'dropdown-menu-content' && !trigger?.matches('[aria-label^="More for "]')) continue
            const model = menu.querySelector(':scope > [role="menuitem"]')
            if (!model) continue
            const agentId = menuAgent
            const pinned = pinnedIds().includes(agentId)
            const item = document.createElement('div')
            item.setAttribute('role', 'menuitem')
            item.setAttribute(PIN_ITEM, '')
            item.setAttribute('tabindex', '-1')
            item.dataset.slot = model.dataset.slot ?? ''
            item.className = model.className
            item.innerHTML = PIN_ICON
            item.append(pinned ? UNPIN : PIN_TO_TOP)
            item.addEventListener('pointerenter', () => item.focus())
            item.addEventListener('click', () => {
                if (pinned) window.crewCubedPage.unpin(agentId)
                else window.crewCubedPage.pin(agentId)
                menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
            })
            const separator = menu.querySelector(':scope > [role="separator"]')
            if (separator) separator.before(item)
            else menu.prepend(item)
        }
    }
`
}

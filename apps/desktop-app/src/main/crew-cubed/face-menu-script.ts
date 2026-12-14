import { blocksStrings } from '../../shared/crew-blocks/strings'

// [CREW-CUBED] Pinned-face menu (docs/crew-cubed/face-menu.md). The part of the hosted page script that
// opens a menu (Open, Unpin except on Chief) on a right-click of a pinned face of the page's narrow Home.
// Runs inside hostedPageScript's function, after keepChiefFirst: it reads `chief` and `PINS_KEY`.
export function faceMenuScript(): string {
    const strings = blocksStrings('en')
    return `
    const FACE_MENU_ID = 'crew-cubed-face-menu'
    const FACE_OPEN = ${JSON.stringify(strings.faceMenuOpen)}
    const FACE_UNPIN = ${JSON.stringify(strings.faceMenuUnpin)}
    const FACE_NEXT_LOAD = ${JSON.stringify(strings.faceMenuUnpinNextLoad)}
    const FACE_RELOADED_KEY = 'crew-cubed:face-menu-reload'
    let faceMenu = null

    function fiberOf(node) {
        const key = Object.keys(node).find((name) => name.startsWith('__reactFiber$'))
        return key ? node[key] : null
    }

    // A pinned face is a button drawn by the page's PinnedDisc: its props hold the coworker, onOpen and unseen.
    function pinnedFaceOf(target) {
        const button = target?.closest?.('button')
        if (!button) return null
        let fiber = fiberOf(button)
        for (let depth = 0; fiber && depth < 5; depth++, fiber = fiber.return) {
            const props = fiber.memoizedProps
            if (props && typeof props.agent?.id === 'string' && typeof props.onOpen === 'function' && 'unseen' in props) return { button, fiber, agent: props.agent }
        }
        return null
    }

    function storedPins() {
        const found = []
        for (let index = 0; index < localStorage.length; index++) {
            const key = localStorage.key(index)
            if (!key?.startsWith(PINS_KEY)) continue
            try {
                const pins = JSON.parse(localStorage.getItem(key) ?? '[]')
                if (Array.isArray(pins)) found.push({ key, pins })
            } catch {}
        }
        return found
    }

    const sameList = (a, b) => a.length === b.length && a.every((value, index) => value === b[index])

    // The page's pins state: a useState hook, above the face, whose list is exactly one stored pins list.
    function pinsStateOf(face) {
        const stored = storedPins()
        let fiber = face.fiber.return
        for (let depth = 0; fiber && depth < 20; depth++, fiber = fiber.return) {
            if (fiber.memoizedProps?.agent) continue
            for (let hook = fiber.memoizedState; hook && typeof hook === 'object'; hook = hook.next) {
                const value = hook.memoizedState
                if (typeof hook.queue?.dispatch !== 'function' || !Array.isArray(value) || !value.includes(face.agent.id)) continue
                const matches = stored.filter(({ pins }) => sameList(pins, value))
                if (matches.length === 1) return { key: matches[0].key, pins: value, dispatch: hook.queue.dispatch }
            }
        }
        return null
    }

    function closeFaceMenu(refocus) {
        if (!faceMenu) return
        const { node, face } = faceMenu
        faceMenu = null
        node.remove()
        if (refocus && face.button.isConnected) face.button.focus()
    }

    function noteNextLoad(face) {
        if (face.button.nextElementSibling?.dataset.crewCubedFaceNote !== undefined) return
        const note = document.createElement('span')
        note.textContent = FACE_NEXT_LOAD
        note.setAttribute('role', 'status')
        note.dataset.crewCubedFaceNote = ''
        note.style.cssText = 'display:block;font-size:11px;line-height:1.2;color:var(--muted-foreground, #666);text-align:center'
        face.button.after(note)
    }

    function unpinFace(face) {
        const state = pinsStateOf(face)
        if (!state) return noteNextLoad(face)
        const next = state.pins.filter((pin) => pin !== face.agent.id)
        localStorage.setItem(state.key, JSON.stringify(next))
        state.dispatch(next)
        requestAnimationFrame(() => requestAnimationFrame(() => {
            if (!face.button.isConnected) return
            const field = document.activeElement
            const typing = field?.matches?.('textarea, input, [contenteditable="true"]') && (field.value || field.textContent?.trim())
            if (typing || Date.now() - Number(sessionStorage.getItem(FACE_RELOADED_KEY) ?? 0) < 30000) return noteNextLoad(face)
            sessionStorage.setItem(FACE_RELOADED_KEY, String(Date.now()))
            location.reload()
        }))
    }

    function openFaceMenu(face, x, y) {
        closeFaceMenu(false)
        const items = [{ label: FACE_OPEN, run: () => face.button.click() }]
        if (chief && face.agent.id !== chief.id && pinsStateOf(face)) items.push({ label: FACE_UNPIN, run: () => unpinFace(face) })
        const node = document.createElement('div')
        node.id = FACE_MENU_ID
        node.setAttribute('role', 'menu')
        node.setAttribute('aria-label', String(face.agent.name ?? ''))
        node.style.cssText = 'position:fixed;z-index:2147483600;min-width:140px;padding:4px;border-radius:8px;border:1px solid var(--border, rgba(0,0,0,.12));'
            + 'background:var(--popover, #fff);color:var(--popover-foreground, #111);box-shadow:0 8px 24px rgba(0,0,0,.18);font-size:14px'
        const buttons = items.map(({ label, run }, index) => {
            const item = document.createElement('button')
            item.type = 'button'
            item.setAttribute('role', 'menuitem')
            item.tabIndex = index === 0 ? 0 : -1
            item.textContent = label
            item.style.cssText = 'display:block;width:100%;text-align:start;padding:6px 10px;border-radius:6px;background:transparent;color:inherit;border:0;cursor:default'
            item.addEventListener('mouseenter', () => item.focus())
            item.addEventListener('focus', () => { item.style.background = 'var(--accent, rgba(0,0,0,.06))' })
            item.addEventListener('blur', () => { item.style.background = 'transparent' })
            item.addEventListener('click', () => { closeFaceMenu(false); run() })
            node.appendChild(item)
            return item
        })
        node.addEventListener('keydown', (event) => {
            const at = buttons.indexOf(document.activeElement)
            const move = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key]
            if (move !== undefined) {
                event.preventDefault()
                const next = buttons[(move + buttons.length) % buttons.length]
                buttons.forEach((button) => { button.tabIndex = button === next ? 0 : -1 })
                next.focus()
            } else if (event.key === 'Escape' || event.key === 'Tab') {
                event.preventDefault()
                closeFaceMenu(true)
            } else if (event.key === ' ') {
                event.preventDefault()
                document.activeElement?.click()
            }
        })
        document.body.appendChild(node)
        const width = node.offsetWidth, height = node.offsetHeight
        node.style.left = Math.max(4, Math.min(x, window.innerWidth - width - 4)) + 'px'
        node.style.top = Math.max(4, Math.min(y, window.innerHeight - height - 4)) + 'px'
        faceMenu = { node, face }
        buttons[0].focus()
    }

    document.addEventListener('contextmenu', (event) => {
        const face = pinnedFaceOf(event.target)
        if (!face) return
        event.preventDefault()
        const keyboard = event.clientX === 0 && event.clientY === 0
        const box = face.button.getBoundingClientRect()
        openFaceMenu(face, keyboard ? box.left : event.clientX, keyboard ? box.bottom : event.clientY)
    }, true)
    // macOS sends no contextmenu for the keyboard: Shift+F10 and the Menu key open it at the focused face.
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
        const face = pinnedFaceOf(document.activeElement)
        if (!face) return
        event.preventDefault()
        const box = face.button.getBoundingClientRect()
        openFaceMenu(face, box.left, box.bottom)
    }, true)
    document.addEventListener('pointerdown', (event) => { if (faceMenu && !faceMenu.node.contains(event.target)) closeFaceMenu(false) }, true)
    // Only a scroll that moves the face: a chat streaming in a panel beside it leaves the menu open.
    document.addEventListener('scroll', (event) => {
        if (faceMenu && (event.target === document || event.target?.contains?.(faceMenu.face.button))) closeFaceMenu(false)
    }, true)
    window.addEventListener('blur', () => closeFaceMenu(false))

    function keepFaceMenu() {
        if (faceMenu && !faceMenu.face.button.isConnected) closeFaceMenu(false)
    }
`
}

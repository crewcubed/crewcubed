import { CHIEF_STAR, CHIEF_STAR_COLOUR } from '@rerun/contracts'
import { PAGE_STRINGS } from '../../shared/crew-blocks/strings'

// Drawn with the theme's own variables: the page's stylesheet holds only the utility classes Rerun uses.
export const RECENT_LIST_CSS = [
    '[data-crew-cubed-order="recent"] [data-crew-cubed-dept] { display: none }',
    '.crew-cubed-order { margin-inline-start: 8px; display: flex; align-items: center; gap: 2px; border-radius: 6px; padding: 2px; background: var(--muted) }',
    '.crew-cubed-order-option { border-radius: 4px; padding: 1px 6px; font-size: 11px; font-weight: 500; color: var(--muted-foreground) }',
    '.crew-cubed-order-option:hover { color: var(--foreground) }',
    '.crew-cubed-order-option[aria-checked="true"] { background: var(--background); color: var(--foreground); box-shadow: 0 1px 2px rgb(0 0 0 / 0.08) }',
    '.crew-cubed-recent { display: flex; flex-direction: column; gap: 2px }',
    '.crew-cubed-recent-row { display: flex; width: 100%; height: 36px; align-items: center; gap: 8px; border-radius: 8px; padding: 0 8px; text-align: start; font-size: 14px; color: var(--foreground) }',
    '.crew-cubed-recent-row:hover { background: var(--accent) }',
    '.crew-cubed-recent-row:focus-visible { outline: 2px solid var(--ring); outline-offset: -2px }',
    '.crew-cubed-recent-face { width: 24px; height: 24px; flex-shrink: 0; object-fit: contain }',
    // [CREW-CUBED] Our Chief's gold star (crew-cubed-chief.ts), on his picture and before his name.
    '.crew-cubed-face-wrap { position: relative; display: inline-flex; flex-shrink: 0 }',
    `.crew-cubed-chief-badge { position: absolute; top: -4px; right: -4px; width: 13px; height: 13px; border-radius: 50%; background: ${CHIEF_STAR_COLOUR}; color: #fff; font-size: 9px; line-height: 13px; text-align: center; box-shadow: 0 0 0 2px var(--background); pointer-events: none }`,
    `.crew-cubed-chief-star { margin-inline-end: 4px; color: ${CHIEF_STAR_COLOUR} }`,
    '.crew-cubed-recent-name { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }',
    '.crew-cubed-recent-waiting { flex-shrink: 0; border-radius: 9999px; padding: 0 6px; font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; background: var(--attention); color: var(--background) }',
    '.crew-cubed-recent-age { flex-shrink: 0; font-size: 11px; font-variant-numeric: tabular-nums; color: var(--muted-foreground) }',
].join(' ')

// [CREW-CUBED] Recent | Dept. on the Conversation list (docs/crew-cubed/conversation-order.md). The part
// of the hosted page script that draws, at the top of the page's wide list, a switch between the page's
// own list by Dept. and our list of Crew Members, newest conversation first. The main process sends the
// rows, already ordered (recent-order.ts); a click goes back to it through window.crewCubedPage.
// Runs inside hostedPageScript's function: it reads cubePictures from templateCardsScript, chiefPicture
// from portraitCubesScript and fiberOf from faceMenuScript.
export function recentListScript(): string {
    const strings = PAGE_STRINGS.chief
    return `
    const LIST_ORDER_KEY = 'crew-cubed:list-order:'
    const ORDER_ID = 'crew-cubed-list-order'
    const RECENT_ID = 'crew-cubed-recent'
    const ORDER_LABEL = ${JSON.stringify(strings.listOrder)}
    const RECENT_LABEL = ${JSON.stringify(strings.listRecent)}
    const DEPT_LABEL = ${JSON.stringify(strings.listDept)}
    const WAITING_LABEL = ${JSON.stringify(strings.listWaiting)}
    const CHIEF_STAR = ${JSON.stringify(CHIEF_STAR)}
    // Chief, or Butler in a Personal workspace (chief-pin.ts says which).
    const STAR_LABELS = ${JSON.stringify({ chief: PAGE_STRINGS.chief.chiefStar, butler: PAGE_STRINGS.butler.chiefStar })}
    const starLabel = () => STAR_LABELS[window.__crewCubedLeadKind === 'butler' ? 'butler' : 'chief']
    let recent = null
    let drawnKey = ''
    let toldOrder = ''
    window.__crewCubedRecent = (payload) => {
        recent = payload && typeof payload.workspace === 'string' && Array.isArray(payload.rows) ? payload : null
        soon()
    }

    // The page's wide list (its sidebar): a nav under an aside, the heading row just above it, and in it
    // the Dept. sections, each opening on its fold button. Null when the page drew something else (its
    // narrow Home, a reshaped sidebar): then nothing of ours is drawn and the page's list stays as it is.
    function wideList() {
        for (const nav of document.querySelectorAll('aside > nav[aria-label]')) {
            const heading = nav.previousElementSibling?.querySelector(':scope > h2')
            const holder = nav.querySelector('section[aria-label]')?.parentElement
            if (!heading || !holder) continue
            const depts = [...holder.children].filter((child) => child.matches('section[aria-label]') && child.querySelector('button[aria-expanded]'))
            if (depts.length) return { nav, holder, heading, depts }
        }
        return null
    }

    function listOrder() {
        if (!recent) return 'dept'
        try { return localStorage.getItem(LIST_ORDER_KEY + recent.workspace) === 'recent' ? 'recent' : 'dept' } catch { return 'dept' }
    }

    function setListOrder(order) {
        if (!recent) return
        try { localStorage.setItem(LIST_ORDER_KEY + recent.workspace, order) } catch {}
        drawnKey = ''
        soon()
    }

    function tellOrder(order) {
        if (toldOrder === order) return
        toldOrder = order
        window.crewCubedPage?.listOrder?.(order)
    }

    function clearRecentList() {
        document.getElementById(ORDER_ID)?.remove()
        document.getElementById(RECENT_ID)?.remove()
        for (const node of document.querySelectorAll('[data-crew-cubed-order]')) delete node.dataset.crewCubedOrder
        for (const node of document.querySelectorAll('[data-crew-cubed-dept]')) delete node.dataset.crewCubedDept
        drawnKey = ''
    }

    function orderSwitch(order) {
        const group = document.createElement('div')
        group.id = ORDER_ID
        group.setAttribute('role', 'radiogroup')
        group.setAttribute('aria-label', ORDER_LABEL)
        group.className = 'crew-cubed-order'
        for (const [value, label] of [['recent', RECENT_LABEL], ['dept', DEPT_LABEL]]) {
            const button = document.createElement('button')
            button.type = 'button'
            button.setAttribute('role', 'radio')
            button.setAttribute('aria-checked', String(order === value))
            button.className = 'crew-cubed-order-option'
            say(button, label, () => button.textContent, (words) => { button.textContent = words })
            button.addEventListener('click', () => setListOrder(value))
            group.appendChild(button)
        }
        return group
    }

    function recentRow(row) {
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.crewCubedAgent = row.id
        button.className = 'crew-cubed-recent-row'
        const picture = typeof row.picture === 'string' ? row.picture : row.chief && chiefPicture ? chiefPicture : typeof row.cube === 'number' && cubePictures ? cubePictures[row.cube] : null
        const face = document.createElement(picture ? 'img' : 'span')
        face.className = 'crew-cubed-recent-face'
        if (picture) { face.src = picture; face.alt = '' }
        else face.setAttribute('aria-hidden', 'true')
        const name = document.createElement('span')
        name.className = 'crew-cubed-recent-name'
        name.textContent = row.name
        if (row.chief) {
            const wrap = document.createElement('span')
            wrap.className = 'crew-cubed-face-wrap'
            const badge = document.createElement('span')
            badge.className = 'crew-cubed-chief-badge'
            badge.setAttribute('aria-hidden', 'true')
            badge.textContent = CHIEF_STAR
            wrap.append(face, badge)
            const star = document.createElement('span')
            star.className = 'crew-cubed-chief-star'
            star.setAttribute('role', 'img')
            star.setAttribute('aria-label', starLabel())
            star.title = starLabel()
            star.textContent = CHIEF_STAR
            name.prepend(star)
            button.append(wrap, name)
        } else button.append(face, name)
        if (row.pending > 0) {
            const waiting = document.createElement('span')
            waiting.className = 'crew-cubed-recent-waiting'
            waiting.textContent = String(row.pending)
            waiting.setAttribute('aria-label', WAITING_LABEL.replace('{count}', String(row.pending)))
            button.appendChild(waiting)
        }
        if (row.age) {
            const age = document.createElement('span')
            age.className = 'crew-cubed-recent-age'
            age.textContent = row.age
            button.appendChild(age)
        }
        button.addEventListener('click', () => window.crewCubedPage?.open?.(row.id))
        button.addEventListener('contextmenu', (event) => {
            event.preventDefault()
            openRowMenu(row.id, event.clientX, event.clientY)
        })
        button.addEventListener('keydown', (event) => {
            if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
            event.preventDefault()
            const box = button.getBoundingClientRect()
            openRowMenu(row.id, box.left + 24, box.bottom)
        })
        return button
    }

    // A right click on our row opens the page's own row menu (New Conversation, Crew Member Card, Rename,
    // Share, Duplicate, Save as Template, Move to Dept., Delete) at the pointer: the page's hidden row for
    // that Crew Member gets the click. Its actions open the workspace's dialogs, not the row's. A row in a
    // folded Dept. is not drawn by the page, so that Dept. opens for the menu and folds again after it.
    function propOf(node, key) {
        let fiber = fiberOf(node)
        for (let depth = 0; fiber && depth < 20; depth++, fiber = fiber.return) {
            const value = fiber.memoizedProps?.[key]
            if (value) return value
        }
        return null
    }

    function pageRowOf(agentId) {
        for (const row of document.querySelectorAll('aside > nav section [data-slot="context-menu-trigger"]')) {
            if (propOf(row, 'agent')?.id === agentId) return row
        }
        return null
    }

    function foldedDeptOf(agentId) {
        for (const dept of document.querySelectorAll('[data-crew-cubed-dept]')) {
            const fold = dept.querySelector('button[aria-expanded="false"]')
            if (fold && propOf(dept, 'section')?.members?.some((member) => member.id === agentId)) return fold
        }
        return null
    }

    function refoldAfterMenu(fold) {
        const started = Date.now()
        let seen = false
        const watch = setInterval(() => {
            if (document.querySelector('[data-slot="context-menu-content"]')) { seen = true; return }
            if (!seen && Date.now() - started < 1000) return
            clearInterval(watch)
            if (fold.isConnected && fold.getAttribute('aria-expanded') === 'true') fold.click()
        }, 100)
    }

    function openRowMenu(agentId, x, y) {
        const showMenu = (row) => row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }))
        const row = pageRowOf(agentId)
        if (row) { showMenu(row); return }
        const fold = foldedDeptOf(agentId)
        if (!fold) return
        fold.click()
        let tries = 0
        const wait = setInterval(() => {
            const drawn = pageRowOf(agentId)
            if (!drawn && ++tries < 20) return
            clearInterval(wait)
            if (drawn) showMenu(drawn)
            refoldAfterMenu(fold)
        }, 50)
    }

    function drawRecentList() {
        const list = recent && window.crewCubedPage ? wideList() : null
        if (!list) { clearRecentList(); if (window.crewCubedPage) tellOrder('dept'); return }
        const order = listOrder()
        tellOrder(order)
        const pinned = inPinnedStrip()
        const key = order + '|' + JSON.stringify(recent.rows) + '|' + [...pinned].join(',') + '|' + (cubePictures ? cubePictures.length : 0) + '|' + !!chiefPicture
        const switchHere = document.getElementById(ORDER_ID)?.previousElementSibling === list.heading
        const listHere = order === 'dept' || (document.getElementById(RECENT_ID)?.parentElement === list.holder && list.depts.every((dept) => 'crewCubedDept' in dept.dataset))
        if (key === drawnKey && switchHere && listHere) return
        clearRecentList()
        list.heading.after(orderSwitch(order))
        if (order === 'recent') {
            const container = document.createElement('div')
            container.id = RECENT_ID
            container.setAttribute('role', 'list')
            container.className = 'crew-cubed-recent'
            for (const row of recent.rows.filter((row) => !pinned.has(row.id))) {
                const item = document.createElement('div')
                item.setAttribute('role', 'listitem')
                item.appendChild(recentRow(row))
                container.appendChild(item)
            }
            list.depts[0].before(container)
            for (const dept of list.depts) dept.dataset.crewCubedDept = ''
            list.nav.dataset.crewCubedOrder = 'recent'
        }
        drawnKey = key
    }
`
}

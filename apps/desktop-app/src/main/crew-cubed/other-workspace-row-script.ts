// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The part of the hosted page script that puts the plan's other workspace under the person's workspaces, as the phone does
// (docs/crew-cubed/crew-home-plan.md): a plus while it can be turned on, a line while it is being made, and a way into it
// until the page's own list has it. Found by the props the list is given, not by its looks. Runs inside
// hostedPageScript's function, after faceMenuScript (fiberOf); drawOtherWorkspace() is called on every update.
export const OTHER_WORKSPACE_ROW_ATTRIBUTE = 'data-crew-cubed-other-workspace'
const ASK_MS = 3_000

const PLUS = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d="M5 12h14"/><path d="M12 5v14"/></svg>'

export function otherWorkspaceRowScript(): string {
    return `
    let otherRow = null
    let otherAskedAt = 0

    // The rows of the list of workspaces, and what the page knows of them.
    function workspaceList(menu) {
        const rows = [...menu.querySelectorAll('[role="menuitem"]:not([${OTHER_WORKSPACE_ROW_ATTRIBUTE}])')].filter((item) => {
            for (let fiber = fiberOf(item), depth = 0; fiber && depth < 60; depth++, fiber = fiber.return) {
                if (typeof fiber.memoizedProps?.onCreate === 'function' && 'managed' in fiber.memoizedProps) return true
            }
            return false
        })
        const last = rows.filter((item) => item.querySelector('img')).at(-1)
        if (!last) return null
        for (let fiber = fiberOf(last); fiber; fiber = fiber.return) {
            const known = fiber.memoizedProps?.value?.workspaces
            if (Array.isArray(known)) return { last, ids: known.map((workspace) => workspace?.id) }
        }
        return { last, ids: null }
    }

    function askOther() {
        if (Date.now() - otherAskedAt < ${ASK_MS}) return
        otherAskedAt = Date.now()
        setTimeout(soon, ${ASK_MS} + 50)
        window.crewCubedPage.otherWorkspace().then((row) => {
            otherRow = row
            soon()
        }).catch(() => {})
    }

    function drawOtherWorkspace() {
        if (!window.crewCubedPage?.otherWorkspace) return
        for (const menu of document.querySelectorAll('[role="menu"]')) {
            const list = workspaceList(menu)
            if (!list) continue
            askOther()
            const there = menu.querySelector('[${OTHER_WORKSPACE_ROW_ATTRIBUTE}]')
            // Made and in the list: nothing to add. A list we cannot read is never told twice.
            const listed = otherRow?.opens !== undefined && (!list.ids || list.ids.includes(otherRow.opens))
            if (!otherRow || listed) {
                there?.remove()
                continue
            }
            const drawn = JSON.stringify(otherRow)
            if (there?.getAttribute('${OTHER_WORKSPACE_ROW_ATTRIBUTE}') === drawn) continue
            const item = document.createElement('div')
            item.setAttribute('${OTHER_WORKSPACE_ROW_ATTRIBUTE}', drawn)
            item.setAttribute('role', 'menuitem')
            item.tabIndex = -1
            item.className = list.last.className
            item.innerHTML = ${JSON.stringify(PLUS)} + '<span class="flex-1 truncate"></span>'
            item.querySelector('span').textContent = otherRow.label
            if (otherRow.tag) {
                const tag = document.createElement('span')
                tag.className = 'shrink-0 rounded-full bg-brand/15 px-2 py-0.5 text-xs font-medium text-brand-text'
                tag.style.fontSize = '10px'
                tag.textContent = otherRow.tag
                item.append(tag)
            }
            if (!otherRow.enabled) {
                item.setAttribute('aria-disabled', 'true')
                item.setAttribute('data-disabled', '')
            } else {
                // The menu's gliding highlight follows its own rows only.
                item.addEventListener('pointerenter', () => item.classList.add('bg-popover-hover'))
                item.addEventListener('pointerleave', () => item.classList.remove('bg-popover-hover'))
                const run = (event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    document.querySelectorAll('[role="menu"]').forEach((open) => open.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
                    window.crewCubedPage.useOtherWorkspace()
                }
                item.addEventListener('click', run)
                item.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') run(event) })
            }
            there?.remove()
            list.last.after(item)
        }
    }
`
}

// [CREW-CUBED] Upgrades row. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The part of the hosted page script that adds an Upgrades row to the sidebar, right under Templates
// (Jason, 2026-12-16: not in the Window menu). It copies the Templates row's look and opens the Upgrades
// window over the workspace through `window.crewCubedPage.openUpgrades` (main window only). Runs inside
// hostedPageScript's function; drawUpgradesRow() is called on every update.
import { UPGRADES_STRINGS } from '../../shared/crew-upgrades/strings'

// Lucide's circle-arrow-up (ISC), at the sidebar's 18px grid and stroke.
export const UPGRADES_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" width="18px" height="18px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><circle cx="12" cy="12" r="10"/><path d="m16 12-4-4-4 4"/><path d="M12 16V8"/></svg>'

export const UPGRADES_ROW_ATTRIBUTE = 'data-crew-cubed-upgrades'

export function upgradesNavScript(): string {
    return `
    const UPGRADES_LABEL = ${JSON.stringify(UPGRADES_STRINGS.menu)}
    const UPGRADES_ICON = ${JSON.stringify(UPGRADES_ICON)}

    // Rerun's Templates row: a sidebar button whose icon is the four-square grid.
    function templatesRow() {
        for (const button of document.querySelectorAll('button')) {
            const svg = button.querySelector(':scope > svg')
            if (!svg || svg.querySelectorAll(':scope > rect').length !== 4) continue
            if (!button.querySelector(':scope > span.truncate')) continue
            return button
        }
        return null
    }

    function drawUpgradesRow() {
        if (!window.crewCubedPage?.openUpgrades) return
        const templates = templatesRow()
        if (!templates) return
        const next = templates.nextElementSibling
        if (next?.hasAttribute('${UPGRADES_ROW_ATTRIBUTE}')) return
        document.querySelectorAll('[${UPGRADES_ROW_ATTRIBUTE}]').forEach((row) => row.remove())
        const row = document.createElement('button')
        row.type = 'button'
        row.className = templates.className
        row.setAttribute('${UPGRADES_ROW_ATTRIBUTE}', '1')
        row.innerHTML = UPGRADES_ICON + '<span class="truncate"></span>'
        row.querySelector('span').textContent = UPGRADES_LABEL
        row.addEventListener('click', () => window.crewCubedPage?.openUpgrades?.())
        templates.after(row)
    }
`
}

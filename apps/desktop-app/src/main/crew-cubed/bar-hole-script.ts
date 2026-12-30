// [CREW-CUBED] Two views. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The part of the hosted page script that keeps the Conversation / Crew HQ switch clickable. The bar is a
// view of its own above the page, but macOS takes the window's drag regions from every view: the page's
// title band (a drag region) under the switch won over the bar's no-drag switch, so a click on Crew HQ
// started a window drag and never reached the bar (Jason, 2026-12-16, 0.13.16). A no-drag hole in the page,
// right under the bar, gives the switch its clicks back. Runs inside hostedPageScript's function;
// drawBarHole() is called on every update.
import { BAR_WIDTH, BAR_WIDTH_WITH_COLLAB } from '../../shared/crew-blocks/views'

export const BAR_HOLE_ID = 'crew-cubed-bar-hole'
// Covers the title band and the bar's floating place in full screen (6 px down, 32 px tall).
const HOLE_HEIGHT = 40

export function barHoleScript(withCollab = false): string {
    return `
    function drawBarHole() {
        if (document.getElementById('${BAR_HOLE_ID}')) return
        const hole = document.createElement('div')
        hole.id = '${BAR_HOLE_ID}'
        hole.setAttribute('aria-hidden', 'true')
        hole.style.cssText = 'position:fixed;top:0;left:50%;width:${withCollab ? BAR_WIDTH_WITH_COLLAB : BAR_WIDTH}px;height:${HOLE_HEIGHT}px;transform:translateX(-50%);-webkit-app-region:no-drag;pointer-events:none;z-index:2147483647'
        document.documentElement.appendChild(hole)
    }
`
}

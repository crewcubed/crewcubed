// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The part of the plane on screen, in building units, read from the scroll position: what the director
// needs to start scenes only where someone looks and the player to skip legs no one sees.

import type { HqRect } from '@rerun/contracts'

export function visibleRect(scroller: HTMLElement | null, plane: HTMLElement | null): HqRect | null {
    if (!scroller || !plane) return null
    const view = scroller.getBoundingClientRect()
    const at = plane.getBoundingClientRect()
    const x = Math.max(0, view.left - at.left)
    const y = Math.max(0, view.top - at.top)
    const width = Math.min(at.right, view.right) - Math.max(at.left, view.left)
    const height = Math.min(at.bottom, view.bottom) - Math.max(at.top, view.top)
    if (width <= 0 || height <= 0) return null
    return { x, y, width, height }
}

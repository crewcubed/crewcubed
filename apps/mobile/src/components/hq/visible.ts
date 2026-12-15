// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The part of the plane on screen, in building units, from the two scroll offsets and the size of the
// window onto the plane: what the director needs to start scenes only where someone looks, the player
// to skip legs no one sees, and the plane to mount only the characters near it.

import type { HqRect } from '@rerun/contracts'

export type HqScroll = { x: number; y: number; width: number; height: number }

// `inset`: the space between the scroll area's edge and the plane (the sky above the roof).
export function visibleRect(scroll: HqScroll, plane: { width: number; height: number }, inset: { left: number; top: number }): HqRect | null {
    const x = Math.max(0, scroll.x - inset.left)
    const y = Math.max(0, scroll.y - inset.top)
    const width = Math.min(plane.width, scroll.x - inset.left + scroll.width) - x
    const height = Math.min(plane.height, scroll.y - inset.top + scroll.height) - y
    if (width <= 0 || height <= 0) return null
    return { x, y, width, height }
}

// The rect grown by one window each way: characters inside it are mounted, the rest are not.
export function mountedRect(seen: HqRect | null, scroll: HqScroll): HqRect | null {
    if (!seen) return null
    return { x: seen.x - scroll.width, y: seen.y - scroll.height, width: seen.width + 2 * scroll.width, height: seen.height + 2 * scroll.height }
}

export function inside(rect: HqRect | null, x: number, y: number): boolean {
    return rect === null || (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height)
}

// What the stage reads between renders: the scroll offsets, the window and the plane under them.
export class HqViewport {
    readonly scroll: HqScroll
    constructor(
        width: number,
        height: number,
        private plane: { width: number; height: number },
        private inset: { left: number; top: number }
    ) {
        this.scroll = { x: 0, y: 0, width, height }
    }
    place(width: number, height: number, plane: { width: number; height: number }, inset: { left: number; top: number }) {
        this.scroll.width = width
        this.scroll.height = height
        this.plane = plane
        this.inset = inset
    }
    scrolled(axis: 'x' | 'y', offset: number) {
        this.scroll[axis] = offset
    }
    seen(): HqRect | null {
        return visibleRect(this.scroll, this.plane, this.inset)
    }
    mounted(): HqRect | null {
        return mountedRect(this.seen(), this.scroll)
    }
}

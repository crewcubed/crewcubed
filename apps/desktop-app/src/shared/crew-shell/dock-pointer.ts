// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

import type { CoworkerDockRect } from '@rerun/contracts'

// Whether the pointer (relative to the dock's window) is over something the dock draws.
export function pointerOver(point: { x: number; y: number } | null, rects: readonly CoworkerDockRect[]): boolean {
    return point !== null && rects.some((rect) => point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height)
}

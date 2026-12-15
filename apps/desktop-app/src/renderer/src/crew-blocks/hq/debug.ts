// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the end-to-end checks and the measure script read (docs/crew-cubed/crew-hq.md, "Cost"), and the
// levers they pull: `play` starts one scene now, `?hqdemo=full` keeps the cap full, `?hqdemo=off` keeps
// everyone at their desk (the still building of step 2, for the measure script).

import type { HqSceneId } from '@rerun/contracts'

export type HqDebug = {
    movers(): number
    effects(): number
    skipped(): number
    paused(): boolean
    timer(): boolean
    reducedMotion(): boolean
    animations(): number
    playing(): string[]
    play(sceneId: HqSceneId): void
}

declare global {
    interface Window {
        crewHqDebug?: HqDebug
    }
}

const demo = () => new URLSearchParams(window.location.search).get('hqdemo')
export const hqDemo = () => demo() === 'full'
export const hqStill = () => demo() === 'off'

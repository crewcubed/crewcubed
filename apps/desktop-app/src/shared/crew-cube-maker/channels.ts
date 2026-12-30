// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The window where a customer makes a cube of their own (docs/crew-cubed/designs/custom-cubes.md): its page on
// `rerun-shell://app/`, its channels and what crosses them. The main process keeps whose cube it is and calls the Crew
// Cubed service; the page only draws.
import type { UpgradesResult } from '../crew-upgrades/channels'

export const CREW_CUBE_MAKER_PAGE = '/crew-cube-maker.html'

export const CREW_CUBE_MAKER_IPC = {
    wearer: 'crew-cube-maker:wearer',
    save: 'crew-cube-maker:save',
    close: 'crew-cube-maker:close',
} as const

export const CREW_CUBE_MAKER_EVENTS = { refresh: 'crew-cube-maker:refresh' } as const

// `code`: the custom cube worn now, if any.
export type CubeWearer = { name: string; code: string | null }

export type CrewCubeMakerApi = {
    wearer: () => Promise<CubeWearer | null>
    save: (code: string) => Promise<UpgradesResult<null>>
    close: () => void
    // Another Crew Member's cube was asked for while the window was open.
    onRefresh: (callback: () => void) => () => void
}

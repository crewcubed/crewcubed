// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Called by the marked `loadURL` lines of Rerun's Quick Ask, notch island and coworker dock: the
// shell's own page on an organization's server, null to keep the hub's.

import type { CrewShellPage } from '../../../shared/crew-shell/channels'
import { underBrand } from '../../messages'
import { crewShellPageUrl, wantsLocalShell } from './model'

export { isCrewShellUrl } from './model'

export function crewShellUrl(page: CrewShellPage, origin: string): string | null {
    return wantsLocalShell(origin, underBrand(), process.env.CREW_CUBED_LOCAL_SHELL) ? crewShellPageUrl(page) : null
}

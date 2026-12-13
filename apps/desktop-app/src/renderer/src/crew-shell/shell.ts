// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

import './crew-shell.css'
import { parseCoworkerLook, type CoworkerDockCoworker, type CoworkerLook } from '@rerun/contracts'
import type { CrewShellApi } from '../../../shared/crew-shell/channels'

declare global {
    interface Window {
        crewShell?: CrewShellApi
    }
}

export function crewShell(): CrewShellApi | null {
    return window.crewShell ?? null
}

export function looksOf(coworkers: readonly CoworkerDockCoworker[] | undefined): ReadonlyMap<string, CoworkerLook> {
    return new Map(
        (coworkers ?? []).flatMap((coworker) => {
            const look = parseCoworkerLook(coworker.look)
            return look ? [[coworker.id, look] as const] : []
        }),
    )
}

// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// On Crew Cubed a coworker wears its picture, or its initials, never Rerun's buddy: the same rule
// the web app follows in a white label workspace. Every buddy the dock and the island draw sits
// under this. The pictures come from the main process as data: URLs (the page's CSP allows no
// other image), asked again whenever a coworker's name or picture changes.

import type { CoworkerDockCoworker } from '@rerun/contracts'
import { CoworkerPortraitsProvider, type PortraitIdentity } from '@rerun/ui/inbox'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CrewPictures } from '../../../shared/crew-shell/channels'

function signatureOf(coworkers: readonly CoworkerDockCoworker[]): string {
    return coworkers.map((coworker) => `${coworker.id}\t${coworker.name}\t${coworker.look?.image?.url ?? ''}`).join('\n')
}

export function CrewPortraits({ coworkers, load, children }: { coworkers: readonly CoworkerDockCoworker[]; load: (() => Promise<CrewPictures>) | null; children: ReactNode }) {
    const [pictures, setPictures] = useState<CrewPictures>({})
    const signature = signatureOf(coworkers)

    useEffect(() => {
        if (!load || !signature) return
        let current = true
        void load().then((next) => current && setPictures(next))
        return () => {
            current = false
        }
    }, [load, signature])

    const portraits = useMemo(() => new Map<string, PortraitIdentity>(coworkers.map((coworker) => [coworker.id, { name: coworker.name, imageUrl: pictures[coworker.id] ?? null }])), [coworkers, pictures])
    // Crew Cubed has no Chief of Staff orb: its Chief is a coworker, drawn from the list above.
    const chiefOfStaff = useMemo<PortraitIdentity>(() => ({ name: '', imageUrl: null }), [])
    return (
        <CoworkerPortraitsProvider coworkers={portraits} chiefOfStaff={chiefOfStaff}>
            {children}
        </CoworkerPortraitsProvider>
    )
}

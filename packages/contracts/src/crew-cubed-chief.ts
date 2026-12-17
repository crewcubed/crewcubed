// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// Chief, the lead coworker the install puts in every workspace, is pinned first on every Crew Cubed Home
// (the phone's and the desktop app's) and wears a gold star wherever he is drawn. A workspace may rename
// him and change his picture, so he is found first by the description the install gives him
// (biz-in-a-box/core-crew/skill/install_chief.py CHIEF_DESCRIPTION), then by his name.
const CHIEF_NAME = 'chief'

export const CHIEF_DESCRIPTION = 'Lead coworker of the workspace: knows the team, sends work to the right coworker, builds new ones, keeps the Brain.'

// The star drawn on Chief's picture and before his name, in every app.
export const CHIEF_STAR = '★'
export const CHIEF_STAR_COLOUR = '#f5b301'

type Coworker = { id: string; name: string; description?: string | null }

const squeeze = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()
const MARK = squeeze(CHIEF_DESCRIPTION)

export function isChiefDescription(description: string | null | undefined): boolean {
    return typeof description === 'string' && squeeze(description) === MARK
}

// `knownId`: Chief's id as an app last learnt it from a list that carried descriptions, for a list that
// carries none (the desktop dock's). It counts only while that Crew Member is still listed.
export function chiefIdOf(coworkers: readonly Coworker[], knownId?: string | null): string | null {
    if (knownId && coworkers.some(coworker => coworker.id === knownId)) return knownId
    return (
        coworkers.find(coworker => isChiefDescription(coworker.description))?.id ??
        coworkers.find(coworker => coworker.name.trim().toLowerCase() === CHIEF_NAME)?.id ??
        null
    )
}

export function chiefFirst(ids: readonly string[], chiefId: string | null): string[] {
    return chiefId ? [chiefId, ...ids.filter(id => id !== chiefId)] : [...ids]
}

// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// Chief, the lead coworker the install puts in every workspace, is pinned first on every Crew Cubed Home:
// the phone's and the desktop app's. Found by its name, which the install gives it.
const CHIEF_NAME = 'chief'

export function chiefIdOf(coworkers: readonly { id: string; name: string }[]): string | null {
    return coworkers.find(coworker => coworker.name.trim().toLowerCase() === CHIEF_NAME)?.id ?? null
}

export function chiefFirst(ids: readonly string[], chiefId: string | null): string[] {
    return chiefId ? [chiefId, ...ids.filter(id => id !== chiefId)] : [...ids]
}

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

// Butler, the lead of a Personal workspace (docs/crew-cubed/crew-home-plan.md). A workspace has one lead: Chief
// in a Work workspace, Butler in a Personal one. He is found the way Chief is, after Chief.
const BUTLER_NAME = 'butler'

export const BUTLER_DESCRIPTION = 'Lead Crew Member of the home: knows the Home Crew, sends work to the right one, builds new ones, keeps the home Brain.'

export type LeadKind = 'chief' | 'butler'
export const LEAD_NAMES: Readonly<Record<LeadKind, string>> = { chief: 'Chief', butler: 'Butler' }
export const LEAD_DEPTS: Readonly<Record<LeadKind, string>> = { chief: 'Crew HQ', butler: 'Home Base' }

type Coworker = { id: string; name: string; description?: string | null }

const squeeze = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()
const MARK = squeeze(CHIEF_DESCRIPTION)
const BUTLER_MARK = squeeze(BUTLER_DESCRIPTION)

export function isChiefDescription(description: string | null | undefined): boolean {
    return typeof description === 'string' && squeeze(description) === MARK
}

export function isButlerDescription(description: string | null | undefined): boolean {
    return typeof description === 'string' && squeeze(description) === BUTLER_MARK
}

const named = (coworker: Coworker, name: string) => coworker.name.trim().toLowerCase() === name

// The lead and which one it is. Chief by his description, then by his name; only then Butler, the same way.
export function leadOf(coworkers: readonly Coworker[]): { id: string; kind: LeadKind } | null {
    const chief = coworkers.find(coworker => isChiefDescription(coworker.description)) ?? coworkers.find(coworker => named(coworker, CHIEF_NAME))
    if (chief) return { id: chief.id, kind: 'chief' }
    const butler = coworkers.find(coworker => isButlerDescription(coworker.description)) ?? coworkers.find(coworker => named(coworker, BUTLER_NAME))
    return butler ? { id: butler.id, kind: 'butler' } : null
}

// `knownId`: the lead's id as an app last learnt it from a list that carried descriptions, for a list that
// carries none (the desktop dock's). It counts only while that Crew Member is still listed.
// The name says Chief for the code that was written when he was the only lead: in a Personal workspace it
// answers Butler's id.
export function chiefIdOf(coworkers: readonly Coworker[], knownId?: string | null): string | null {
    if (knownId && coworkers.some(coworker => coworker.id === knownId)) return knownId
    return leadOf(coworkers)?.id ?? null
}

export function chiefFirst(ids: readonly string[], chiefId: string | null): string[] {
    return chiefId ? [chiefId, ...ids.filter(id => id !== chiefId)] : [...ids]
}

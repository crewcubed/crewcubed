// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The words of a Personal workspace (docs/crew-cubed/crew-home-plan.md). Both apps write their texts once, in the
// words of a Work workspace, and show them through here where Butler leads: Butler for Chief, Home Base for Crew HQ,
// Home Crew for Core Crew, Wing for Dept. Shared so the phone and the desktop never say it two ways.
import { LEAD_DEPTS, LEAD_NAMES, type LeadKind } from './crew-cubed-chief.js'

// In order: the longer names first, so "Chief of Staff" never becomes "Butler of Staff".
const HOME_WORDS: readonly [RegExp, string][] = [
    [/\b(?:[Yy]our |[Tt]he )?Chief of Staff\b/g, LEAD_NAMES.butler],
    [/\bChief\b/g, LEAD_NAMES.butler],
    [/\bCrew HQ\b/g, LEAD_DEPTS.butler],
    [/\bCore Crews\b/g, 'Home Crews'],
    [/\bCore Crew\b/g, 'Home Crew'],
    [/\bnobody on your team\b/g, 'nobody in your home'],
]

// A Dept. is a Wing in a home (Jason, 2026-12-27: grand, as in a mansion). "Dept." carries its own full stop, which also
// ends a sentence it closes; "Wing" has none. So the stop stays where a sentence ends there: before a new sentence, and at
// the end of a text long enough to be one, four words ("Only an admin can change Wings."), never of a label ("Untitled Wing").
// The desktop writes this function into the hosted page as text: it reads nothing outside itself.
export function wingWords(text: string): string {
    return text.replace(/\bDept(s?)\./g, (match: string, plural: string, at: number) => {
        const after = text.slice(at + match.length)
        const ends = /^\s*$/.test(after) ? text.trim().split(/\s+/).length >= 4 : /^["”’)]*\s+[A-Z]/.test(after)
        return `Wing${plural}${ends ? '.' : ''}`
    })
}

export function homeWords(text: string): string {
    return wingWords(HOME_WORDS.reduce((said, [from, to]) => said.replace(from, to), text))
}

// A whole pack of texts, however deep: every string in the words of a home, everything else as it was.
export function homePack<T>(texts: T): T {
    if (typeof texts === 'string') return homeWords(texts) as T
    if (Array.isArray(texts)) return texts.map(homePack) as T
    if (texts && typeof texts === 'object') return Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, homePack(value)])) as T
    return texts
}

// The texts for the lead of the open workspace: the same object for Chief, so nothing is copied where nothing changes.
export function packFor<T>(texts: T, lead: LeadKind | null | undefined): T {
    return lead === 'butler' ? homePack(texts) : texts
}

// What the star beside the lead's name is called.
export function leadLabel(lead: LeadKind | null | undefined): string {
    return LEAD_NAMES[lead ?? 'chief']
}

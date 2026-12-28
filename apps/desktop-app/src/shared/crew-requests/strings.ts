// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The words of the window where an admin answers Chief, in English for every locale until the pack is translated.
// The request itself (title, rows, note) is worded by the service.

import { forLead } from '../crew-words'

const REQUESTS_STRINGS = {
    title: 'Chief Needs Your OK',
    intro: 'Chief asks for this in {workspace}. Nothing changes until you approve it.',
    introPlain: 'Chief asks for this. Nothing changes until you approve it.',
    count: '{n} of {total}',
    unknownHint: "If nobody on your team asked for it, decline it.",
    readFirst: 'Scroll to the end of the instructions to approve.',
    characters: '{n} characters',
    approve: 'Approve',
    approving: 'Making it…',
    decline: 'Decline',
    declineAll: 'Decline All',
    later: 'Not Now',
    next: 'Next Request',
    done: 'Done',
    loading: 'Loading…',
    empty: 'Nothing waits for you.',
    loadFailed: "Couldn't load what Chief asked for.",
    noAnswer: "Crew Cubed didn't hear back. It may have happened: look at the Dept. before you try again.",
    signedOut: 'Sign in to your workspace first.',
    retry: 'Try Again',
} as const

export type RequestsText = keyof typeof REQUESTS_STRINGS

export function requestsText(key: RequestsText, values: Record<string, string | number> = {}): string {
    return forLead(REQUESTS_STRINGS)[key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole))
}

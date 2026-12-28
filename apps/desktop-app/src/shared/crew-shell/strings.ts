// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The words of Quick Ask, the notch island and the coworker dock, kept apart from Rerun's language
// packs so a Rerun sync never touches them. English only for now, like Crew HQ's.

import { live } from '../crew-words'

const en = {
    quickAsk: {
        placeholder: 'Ask {name} anything…',
        hint: 'Enter to send · Esc to close',
        sending: 'Sending to {name}…',
        noChief: 'No coworker named Chief in this workspace yet.',
        noWorkspace: 'Open a workspace in the app first.',
        signedOut: 'You’re signed out. Sign in from the app.',
        busy: '{name} is still answering. Try again in a moment.',
        failed: 'That didn’t go through. Try again.',
        openApp: 'Open the app',
        close: 'Close',
    },
    island: {
        label: 'Crew Cubed island',
        needsGo: '{name} needs your go',
        asks: '{name} asks',
        finished: '{name} finished',
        clickToOpen: 'Click to open the chat',
        deny: 'Deny',
        allow: 'Allow',
        askChief: 'Ask Chief',
        openInApp: 'Open in Crew Cubed',
        dismiss: 'Dismiss',
        answered: 'Already answered in the app.',
        failed: 'That didn’t go through. Open it in the app.',
        signedOut: 'You’re signed out. Sign in from the app.',
        reading: 'Reading the request…',
    },
    dock: {
        inbox: 'All notifications',
        allCoworkers: 'All coworkers',
        nothingWaiting: 'Nothing waiting for you.',
        openInApp: 'Open in Crew Cubed',
        close: 'Close',
        waiting: '{name} needs you',
        working: '{name} is working',
        error: '{name} stopped',
        idle: '{name}',
        // [CREW-CUBED] Said after our Chief's name, whatever it is, beside his gold star.
        chiefStar: 'Chief',
        expand: 'Show coworkers',
        grip: 'Move (double-click to fold)',
        add: 'New coworker',
    },
}

export type CrewShellStrings = typeof en

export function crewShellStrings(): CrewShellStrings {
    return live(en)
}

export function fill(text: string, values: Record<string, string | number>): string {
    return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}

// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The words of Quick Ask, the notch island and the coworker dock, kept apart from Rerun's language
// packs so a Rerun sync never touches them. English only for now, like Crew Campus's.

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
        atWork: '{n} at work',
        waiting: 'Needs you',
        error: 'Stopped',
        working: 'Working',
        nobody: 'Nobody is at work right now.',
        askChief: 'Ask Chief',
        approve: 'Approve',
        deny: 'Deny',
        open: 'Open',
        dismiss: 'Later',
        done: 'Finished',
        answered: 'Already answered in the app.',
        failed: 'That didn’t go through. Open it in the app.',
        signedOut: 'You’re signed out. Sign in from the app.',
        reading: 'Reading the request…',
    },
    dock: {
        inbox: 'Inbox',
        inboxEmpty: 'Nothing waiting on you.',
        markRead: 'Mark as read',
        waiting: '{name} needs you',
        working: '{name} is working',
        error: '{name} stopped',
        idle: '{name}',
        expand: 'Show the crew',
        status: { awaiting_approval: 'Approval', awaiting_question: 'Question', done: 'Finished', error: 'Stopped' } as Record<string, string>,
        add: 'New coworker',
    },
}

export type CrewShellStrings = typeof en

export function crewShellStrings(): CrewShellStrings {
    return en
}

export function fill(text: string, values: Record<string, string | number>): string {
    return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}

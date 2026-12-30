// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ's own words (it was called Crew Campus, and Blocks before that), kept apart from Rerun's
// language packs so a Rerun sync never touches them. English only for now: every language falls back to English.
// "The main window" is this desktop app's own window, never the web app in a browser (crew-hq.md answer 17).

import { packFor } from '@rerun/contracts'
import { live } from '../crew-words'

const en = {
    menu: 'Crew HQ',
    title: 'Crew HQ',
    hq: 'Crew HQ',
    templateEyebrow: 'Crew Cubed · Template',
    coreCrewEyebrow: 'Crew Cubed · Core Crew',
    faceMenuOpen: 'Open',
    faceMenuUnpin: 'Unpin',
    faceMenuUnpinNextLoad: 'Unpinned, next time the page loads',
    listOrder: 'Order of the list',
    listRecent: 'Recent',
    listDept: 'Dept.',
    listWaiting: '{count} waiting',
    pinned: 'Pinned',
    pinToTop: 'Pin to Top',
    unpinNamed: 'Unpin {name}',
    pinsReorder: 'Drag to reorder, or press Alt with the arrow keys',
    chief: 'Chief of Staff',
    // [CREW-CUBED] What the gold star on our Chief in the Conversation list says to a screen reader and on hover.
    chiefStar: 'Chief',
    unnamedBox: 'Untitled Dept.',
    signedOut: 'Signed out',
    noWorkspace: 'Open a workspace in the main window to see its Crew HQ',
    unreachable: 'Can’t reach Crew Cubed right now. Showing the last building we saw.',
    loading: 'Loading your team…',
    look: { working: 'Working', waiting: 'Needs you', error: 'Error', idle: 'Idle', offline: 'Asleep' },
    agents: 'Agents',
    search: 'Search agents',
    needsYou: 'Needs you',
    noMatch: 'No agent matches “{q}”',
    coreCrew: 'Core Crew',
    coreCrewsTab: 'Core Crews',
    specialists: 'Specialists',
    specialist: 'Specialist',
    close: 'Close',
    showList: 'Show the list',
    hideList: 'Hide the list',
    handoff: '{from} → {to}',
    pending: 'Requests waiting on you: {n}',
    someone: 'Someone',
    finishTitle: 'Finish in the main window: {action}',
    steps: {
        list: 'In the main window, right-click {name} in the {list} list, then {action}.',
        card: 'In the main window, right-click {name} in the {list} list, choose {card}, then click the name on the card.',
        newBox: 'In the main window, use {action} at the top of the {list} list.',
        deleteBox: 'The main window explains what happens to its agents.',
        greyed: 'If it’s greyed out, the main window tells you why.',
    },
    goToMain: 'Go to the main window',
    cancel: 'Cancel',
    inMainApp: 'In the main window',
    backToChat: 'Back to chat',
    viewSwitch: 'View',
    viewConversation: 'Conversation',
    viewCampus: 'Crew HQ',
    viewCollab: 'Collab',
    collab: {
        opening: 'Opening Crew Collab…',
        'sign-in': 'Crew Collab couldn’t check who you are. Sign out of Crew Cubed and in again, then come back here.',
        busy: 'Too many tries. Wait a quarter of an hour and try again.',
        offline: 'Crew Collab can’t be reached right now. Check your connection and try again.',
        failed: 'Crew Collab didn’t open. Try again in a moment.',
        tryAgain: 'Try again',
        saved: 'Saved in Downloads',
        notSaved: 'Not saved. Try again in a moment.',
    },
    divider: 'Resize the chat and Crew HQ',
    chiefsOffice: 'Chief’s Office',
    executiveSuite: 'Executive Suite',
    noDept: 'No Dept.',
    lobby: 'Lobby',
    familyFloor: 'The Family’s Floor',
    hqFloor: 'Floor {n}',
    crewCount: '{n} Crew Members',
    crewCountOne: '1 Crew Member',
    needYouChip: '{n} need you',
    needYouChipOne: '1 needs you',
    characterLabel: '{name}, {dept}, {status}',
}

export type BlocksStrings = typeof en

const BY_LOCALE: Record<string, BlocksStrings> = { en }

export function blocksStrings(locale: string | null | undefined): BlocksStrings {
    const language = (locale ?? 'en').toLowerCase().split(/[-_]/)[0]
    return live(BY_LOCALE[language] ?? en)
}

// For the scripts added to the hosted page (main/crew-cubed/*-script.ts): they are written once and stay in the page while
// the person moves between workspaces, so they carry both sets of words and pick by `window.__crewCubedLeadKind`.
export const PAGE_STRINGS: { readonly chief: BlocksStrings; readonly butler: BlocksStrings } = { chief: en, butler: packFor(en, 'butler') }

export function fill(text: string, values: Record<string, string | number>): string {
    return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}

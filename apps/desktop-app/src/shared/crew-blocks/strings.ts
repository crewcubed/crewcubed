// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew Campus's own words (it was called Blocks), kept apart from Rerun's language packs so a Rerun
// sync never touches them. English only for now: every language falls back to English.

const en = {
    menu: 'Crew Campus',
    title: 'Crew Campus',
    hq: 'Crew HQ',
    templateEyebrow: 'Crew Cubed · Template',
    coreCrewEyebrow: 'Crew Cubed · Core Crew',
    faceMenuOpen: 'Open',
    faceMenuUnpin: 'Unpin',
    faceMenuUnpinNextLoad: 'Unpinned, next time the page loads',
    chief: 'Chief of Staff',
    unnamedBox: 'Untitled Dept.',
    more: '+{n} more',
    signedOut: 'Signed out',
    noWorkspace: 'Open a workspace in the main window to see its Crew Campus',
    unreachable: 'Can’t reach Crew Cubed right now. Showing the last town we saw.',
    loading: 'Loading your team…',
    look: { working: 'Working', waiting: 'Needs you', error: 'Error', idle: 'Idle', offline: 'Asleep' },
    agents: 'Agents',
    search: 'Search agents',
    needsYou: 'Needs you',
    noMatch: 'No agent matches “{q}”',
    topFloor: 'Top floor',
    floor: 'Floor {n}',
    coreCrew: 'Core Crew',
    notSeated: 'In the lobby (building full)',
    close: 'Close',
    showList: 'Show the list',
    hideList: 'Hide the list',
    handoff: '{from} → {to}',
    waitingMore: '+{n} waiting',
    pending: 'Requests waiting on you: {n}',
    someone: 'Someone',
    noWebgl: '3D view is off on this computer.',
    hint: 'Drag to turn, scroll or pinch to zoom.',
    finishTitle: 'Finish in the main app: {action}',
    steps: {
        list: 'In the main app, right-click {name} in the {list} list, then {action}.',
        card: 'In the main app, right-click {name} in the {list} list, choose {card}, then click the name on the card.',
        newBox: 'In the main app, use {action} at the top of the {list} list.',
        deleteBox: 'The main app explains what happens to its agents.',
        greyed: 'If it’s greyed out, the main app tells you why.',
    },
    goToMain: 'Go to the main app',
    cancel: 'Cancel',
    inMainApp: 'In the main app',
    backToChat: 'Back to chat',
    viewSwitch: 'View',
    viewConversation: 'Conversation',
    viewCampus: 'Crew Campus',
    divider: 'Resize the chat and Crew Campus',
    chiefsOffice: 'Chief’s Office',
    executiveSuite: 'Executive Suite',
    noDept: 'No Dept.',
    lobby: 'Lobby',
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
    return BY_LOCALE[language] ?? en
}

export function fill(text: string, values: Record<string, string | number>): string {
    return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}

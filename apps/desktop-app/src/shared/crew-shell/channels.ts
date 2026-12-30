// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The three windows the hub serves only on Rerun's own domain (Quick Ask, the notch island, the
// coworker dock), drawn by the shell itself on an organization's server: their paths on
// `rerun-shell://app/`, their channels and what crosses them.

import type { CoworkerDockRect, CoworkerDockView, InviteDepts, NotchIslandView, QuickAskShortcutKind } from '@rerun/contracts'

export const CREW_SHELL_PAGES = {
    quickAsk: '/quick-ask.html',
    island: '/notch-island.html',
    dock: '/coworker-dock.html',
} as const

// The dock's view, and our Chief, who wears the gold star on it whatever his name (crew-cubed-chief.ts).
export type CrewDockView = CoworkerDockView & { chiefId?: string | null }

export type CrewShellPage = keyof typeof CREW_SHELL_PAGES

export function crewShellPageOf(pathname: string): CrewShellPage | null {
    const found = (Object.keys(CREW_SHELL_PAGES) as CrewShellPage[]).find((page) => CREW_SHELL_PAGES[page] === pathname)
    return found ?? null
}

export const CREW_SHELL_IPC = {
    quickAskChief: 'crew-shell:quick-ask:chief',
    quickAskSend: 'crew-shell:quick-ask:send',
    quickAskClose: 'crew-shell:quick-ask:close',
    quickAskHold: 'crew-shell:quick-ask:hold',
    quickAskTakePending: 'crew-shell:quick-ask:take-pending',
    quickAskOpenApp: 'crew-shell:quick-ask:open-app',
    dockGet: 'crew-shell:dock:get',
    dockOpen: 'crew-shell:dock:open',
    dockOpenNote: 'crew-shell:dock:open-note',
    dockMarkRead: 'crew-shell:dock:mark-read',
    dockShowMenu: 'crew-shell:dock:show-menu',
    dockSetCollapsed: 'crew-shell:dock:set-collapsed',
    dockSetRegions: 'crew-shell:dock:set-regions',
    dockCreate: 'crew-shell:dock:create',
    dockPictures: 'crew-shell:dock:pictures',
    dockMove: 'crew-shell:dock:move',
    islandGet: 'crew-shell:island:get',
    islandSetInteractive: 'crew-shell:island:set-interactive',
    islandOpen: 'crew-shell:island:open',
    islandOpenNote: 'crew-shell:island:open-note',
    islandMarkRead: 'crew-shell:island:mark-read',
    islandAsk: 'crew-shell:island:ask',
    islandPeek: 'crew-shell:island:peek',
    islandAnswer: 'crew-shell:island:answer',
    islandPictures: 'crew-shell:island:pictures',
} as const

export type QuickAskChief = { status: 'ready'; name: string } | { status: 'no-chief' } | { status: 'no-workspace' }

export type QuickAskSendResult = { status: 'sent' } | { status: 'no-chief' | 'no-workspace' | 'signed-out' | 'busy' | 'failed' | 'empty' }

// What the island may do with a request on the spot. Anything else opens in the app.
export type IslandAsk = { kind: 'approval'; text: string } | { kind: 'question'; text: string; options: string[] } | { kind: 'open' }

export type IslandAnswerResult = 'sent' | 'answered' | 'signed-out' | 'failed'

export type CrewPictures = Record<string, string>

export type CrewShellApi = {
    quickAsk: {
        chief(): Promise<QuickAskChief>
        send(text: string): Promise<QuickAskSendResult>
        close(): void
        hold(busy: boolean): void
        openApp(): void
        onShortcut(callback: (kind: QuickAskShortcutKind) => void): () => void
        onHidden(callback: () => void): () => void
    }
    dock: {
        get(): Promise<CrewDockView | null>
        onChange(callback: (view: CrewDockView) => void): () => void
        open(agentId: string): void
        openNote(noteId: string): void
        markRead(noteId: string): void
        showMenu(agentId?: string): void
        setCollapsed(collapsed: boolean): void
        setRegions(interactive: boolean, rects: CoworkerDockRect[]): void
        create(): void
        // Where the grip left the rail: 0 at the top of the edge, 1 at the bottom.
        move(y: number): void
        // Each coworker's picture as a data: URL, by id; a coworker without one shows its initials.
        pictures(): Promise<CrewPictures>
    }
    island: {
        get(): Promise<NotchIslandView | null>
        onChange(callback: (view: NotchIslandView) => void): () => void
        setInteractive(interactive: boolean): void
        open(agentId: string): void
        openNote(noteId: string): void
        markRead(noteId: string): void
        ask(): void
        peek(noteId: string): Promise<IslandAsk>
        answer(noteId: string, answer: string): Promise<IslandAnswerResult>
        pictures(): Promise<CrewPictures>
    }
}

// `window.crewCubedPage`, for the hosted app's page in the main window only (the Conversation list's
// Recent order, conversation-order.md). The main process checks the sender on every call.
export const CREW_CUBED_PAGE_IPC = {
    open: 'crew-cubed:page:open',
    listOrder: 'crew-cubed:page:list-order',
    pin: 'crew-cubed:page:pin',
    unpin: 'crew-cubed:page:unpin',
    orderPins: 'crew-cubed:page:order-pins',
    // The sidebar's Upgrades row (upgrades-nav-script.ts).
    openUpgrades: 'crew-cubed:page:open-upgrades',
    // The workspace's AI credits left, under Crew Cubed in the AI providers panel (upgrades-nav-script.ts).
    creditsLeft: 'crew-cubed:page:credits-left',
    // A library picture worn from the hub's picture editor (look-picture-script.ts).
    forgetCubePick: 'crew-cubed:page:forget-cube-pick',
    // Rerun's Share dialog showed its link: the same link on our address (share-link-script.ts).
    ourShareLink: 'crew-cubed:page:our-share-link',
    // The Depts. picked for somebody invited (invite-depts-script.ts).
    inviteDepts: 'crew-cubed:page:invite-depts',
    saveInviteDepts: 'crew-cubed:page:save-invite-depts',
    // A cube of the customer's own, from the picture picker (make-cube-script.ts).
    makeCube: 'crew-cubed:page:make-cube',
    // The plan's other workspace, under the list of workspaces (other-workspace-row-script.ts).
    otherWorkspace: 'crew-cubed:page:other-workspace',
    useOtherWorkspace: 'crew-cubed:page:use-other-workspace',
} as const

export type ListOrder = 'recent' | 'dept'

// `opens` is the number of the workspace once it is made.
export type OtherWorkspaceRow = { label: string; tag: string | null; enabled: boolean; opens?: number }

export type CrewCubedPageApi = {
    open: (agentId: string) => void
    listOrder: (order: ListOrder) => void
    pin: (agentId: string) => void
    unpin: (agentId: string) => void
    orderPins: (agentIds: string[]) => void
    openUpgrades: () => void
    creditsLeft: () => Promise<number | null>
    forgetCubePick: (agentId: string) => void
    ourShareLink: (rerunToken: string) => Promise<string | null>
    inviteDepts: () => Promise<InviteDepts | null>
    saveInviteDepts: (email: string, deptIds: string[]) => Promise<{ ok: boolean; message: string | null }>
    makeCube: (agentId: string) => void
    otherWorkspace: () => Promise<OtherWorkspaceRow | null>
    useOtherWorkspace: () => void
}

// [CREW-CUBED] Two views. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Conversation view and Crew HQ view of the main window, without Electron: which one a server last
// showed, where the divider between the chat and Crew HQ sits, and what that makes in pixels.
// Design: docs/crew-cubed/two-views.md.

export type CrewView = 'conversation' | 'board' | 'collab'

export type ViewsFile = { view: Record<string, CrewView>; divider: Record<string, number> }

// What the bar and Crew HQ are told: the view asked for, and whether the window is wide enough
// to show the chat and Crew HQ side by side. `collab`: whether whoever is signed in may use Crew Collab.
export type ViewStatus = { view: CrewView; split: boolean; collab?: boolean }

export const EMPTY_VIEWS: ViewsFile = { view: {}, divider: {} }
export const DEFAULT_DIVIDER = 0.42
export const MIN_CHAT_WIDTH = 360
export const MIN_CAMPUS_WIDTH = 320

const MIN_DIVIDER = 0.25
const MAX_DIVIDER = 0.75
const MAX_SERVERS = 20
const MAX_KEY = 400

function entries<T>(raw: unknown, clean: (value: unknown) => T | null): Record<string, T> {
    if (!raw || typeof raw !== 'object') return {}
    const kept: [string, T][] = []
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        const cleaned = key.length > 0 && key.length <= MAX_KEY ? clean(value) : null
        if (cleaned !== null) kept.push([key, cleaned])
    }
    return Object.fromEntries(kept.slice(-MAX_SERVERS))
}

export function cleanDivider(raw: unknown): number | null {
    return typeof raw === 'number' && Number.isFinite(raw) ? Math.min(MAX_DIVIDER, Math.max(MIN_DIVIDER, raw)) : null
}

export function cleanView(raw: unknown): CrewView | null {
    return raw === 'conversation' || raw === 'board' || raw === 'collab' ? raw : null
}

export function cleanViews(raw: unknown): ViewsFile {
    if (!raw || typeof raw !== 'object') return EMPTY_VIEWS
    const { view, divider } = raw as Record<string, unknown>
    return { view: entries(view, cleanView), divider: entries(divider, cleanDivider) }
}

// Written last, so it is the one kept when there are too many servers.
function withEntry<T>(all: Record<string, T>, key: string, value: T): Record<string, T> {
    const others = Object.entries(all).filter(([candidate]) => candidate !== key)
    return Object.fromEntries([...others, [key, value]].slice(-MAX_SERVERS))
}

export function withView(views: ViewsFile, origin: string, view: CrewView): ViewsFile {
    return { ...views, view: withEntry(views.view, origin, view) }
}

export function withDivider(views: ViewsFile, origin: string, divider: number): ViewsFile {
    return { ...views, divider: withEntry(views.divider, origin, cleanDivider(divider) ?? DEFAULT_DIVIDER) }
}

export function viewOf(views: ViewsFile, origin: string | null): CrewView {
    return (origin && views.view[origin]) || 'conversation'
}

export function dividerOf(views: ViewsFile, origin: string | null): number {
    return (origin && views.divider[origin]) || DEFAULT_DIVIDER
}

// The width of the chat's part in window pixels, or null when the window is too narrow to hold the
// chat and Crew HQ side by side.
export function chatWidth(contentWidth: number, divider: number): number | null {
    if (contentWidth < MIN_CHAT_WIDTH + MIN_CAMPUS_WIDTH) return null
    return Math.min(contentWidth - MIN_CAMPUS_WIDTH, Math.max(MIN_CHAT_WIDTH, Math.round(contentWidth * divider)))
}

// The divider a drag to `x` (window pixels from the content's left edge) asks for.
export function dividerAt(x: number, contentWidth: number): number {
    return contentWidth > 0 && Number.isFinite(x) ? (cleanDivider(x / contentWidth) ?? DEFAULT_DIVIDER) : DEFAULT_DIVIDER
}

// The width of the bar's view above the main page (main/crew-blocks/bar.ts), and of the page's no-drag hole
// under it (main/crew-cubed/bar-hole-script.ts).
export const BAR_WIDTH = 256
export const BAR_WIDTH_WITH_COLLAB = 324

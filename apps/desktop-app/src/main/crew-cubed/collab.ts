// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Lets whoever is signed in here into Crew Collab (the rules are crew-cubed-collab.ts in @rerun/contracts).
// The main process reads the hub's access token from the main window's cookies, as service-call.ts does, and is
// the only one that shows it to Collab. Without an address nothing here runs.

import { app, session as electronSession, type Session, type WebContents } from 'electron'
import { collabProof, createCollabDoor, type CollabDoor, type CollabProof, type CollabScreen } from '@rerun/contracts'
import { DEFAULT_SERVER_URL } from '../../shared/crew-cubed-brand'
import { coworkerDockState, onCoworkerDockState } from '../coworker-dock'
import { getMainWindow } from '../main-window'
import { partitionFor, serverOrigin } from '../server'
import { collabFor } from './collab-model'
import { createCollabView, forgetCollab, type CollabView } from './collab-view'
import { workspaceIdOf } from './local-shell/model'
import { accessTokenOf } from './pins-model'

// Baked in by crew-cubed-vite-plugins.ts: empty, the app has no Collab.
declare const __CREW_COLLAB_URL__: string

// Supabase writes its cookie in parts, and takes the old ones away first.
const COOKIE_SETTLE_MS = 400
// A hub that goes to another page this long after Collab came up was asked to: from the dock, a notification.
const HUB_SETTLE_MS = 3_000

let door: CollabDoor | null = null
let view: CollabView | null = null
let allowed = false
let wanted = false
let workspace: { id: string; person: string } | null = null
let watched: Session | null = null
let settling: ReturnType<typeof setTimeout> | null = null
let shownAt = 0
let hubPath = ''
let hubPage: WebContents | null = null
let onChange = () => {}
let goToConversation = () => {}

function collabAddress(hub: string | null = serverOrigin()): string | null {
    const override = !app.isPackaged || __RERUN_CHANNEL__ !== 'stable' ? process.env.CREW_CUBED_COLLAB_URL : undefined
    return collabFor(hub, __CREW_COLLAB_URL__, override)
}

// Whether this build has Collab at all, whoever is signed in and wherever.
export const hasCollab = () => collabAddress(DEFAULT_SERVER_URL) !== null
export const collabAllowed = () => allowed
export const collabShown = () => view?.shown() === true

const readToken = async (hub: string) => accessTokenOf(await electronSession.fromPartition(partitionFor(hub)).cookies.get({ url: hub }))

// A token that is missing is read twice: while the hub's page renews it, there is none for a moment.
async function readProof(): Promise<CollabProof | null> {
    const hub = serverOrigin()
    if (!hub || !collabAddress()) return null
    const token = (await readToken(hub)) ?? (await new Promise((done) => setTimeout(done, COOKIE_SETTLE_MS)).then(() => readToken(hub)))
    if (!token) workspace = null
    const open = workspaceIdOf(coworkerDockState())
    const proof = collabProof(token, open ?? workspace?.id ?? null)
    // The page that reloads names no workspace for a moment: the same person is still in the one before.
    if (!proof || (!open && workspace?.person !== proof.person)) return null
    workspace = { id: proof.workspace, person: proof.person }
    return proof
}

function checkSoon(): void {
    if (settling) clearTimeout(settling)
    settling = setTimeout(() => {
        settling = null
        watchCookies()
        void door?.check()
    }, COOKIE_SETTLE_MS)
}

function watchCookies(): void {
    const hub = serverOrigin()
    const session = hub ? electronSession.fromPartition(partitionFor(hub)) : null
    if (!session || session === watched) return
    watched = session
    session.cookies.on('changed', (_event, cookie) => {
        if (session === watched && /^sb-[a-z0-9]+-auth-token/.test(cookie.name)) checkSoon()
    })
}

function draw(next: CollabScreen, origin: string): void {
    if (next.kind !== 'closed') {
        // The window closed while a ticket was under way: the next view gets one of its own.
        if (!view && next.kind === 'page') queueMicrotask(() => door?.lost())
        return view?.draw(next)
    }
    const closing = view
    view = null
    closing?.destroy()
    hideCollab()
    void forgetCollab(origin)
    onChange()
}

function dropView(dropped: CollabView): void {
    if (view === dropped) {
        view = null
        wanted = false
        door?.want(false)
        door?.lost()
    }
    dropped.destroy()
}

// False when there is nothing to show: no address, or not for whoever is signed in.
export function showCollab(): boolean {
    const main = getMainWindow()
    const origin = collabAddress()
    if (!main || !origin || !door || !allowed) return false
    if (view && view.main !== main) dropView(view)
    if (!view) {
        const created = createCollabView(main, origin, { landed: (url, status) => door?.landed(url, status), lost: () => door?.lost(), retry: () => door?.retry() })
        view = created
        created.draw({ kind: 'opening' })
        main.once('closed', () => dropView(created))
    }
    if (hubPage !== main.webContents) {
        hubPage = main.webContents
        hubPage.on('did-navigate-in-page', leaveForHub)
    }
    shownAt = Date.now()
    hubPath = pathOf(hubPage.getURL())
    view.show()
    wanted = true
    door.want(true)
    return true
}

function pathOf(url: string): string {
    try {
        const { pathname, search } = new URL(url)
        return pathname + search
    } catch {
        return ''
    }
}

function leaveForHub(_event: unknown, url: string, isMainFrame: boolean): void {
    if (!isMainFrame || !collabShown() || pathOf(url) === hubPath) return
    hubPath = pathOf(url)
    if (Date.now() - shownAt > HUB_SETTLE_MS) goToConversation()
}

export function hideCollab(): void {
    if (!wanted) return
    wanted = false
    door?.want(false)
    view?.hide()
}

export function registerCollab(changed: () => void, conversation: () => void): void {
    onChange = changed
    goToConversation = conversation
    const origin = collabAddress(DEFAULT_SERVER_URL)
    if (door || !origin) return
    door = createCollabDoor({
        origin,
        proof: readProof,
        send: (url, init) => fetch(url, init),
        onAllowed: (next) => {
            allowed = next
            onChange()
        },
        onScreen: (next) => draw(next, origin),
    })
    let known: string | null | undefined
    onCoworkerDockState((state) => {
        const id = workspaceIdOf(state)
        if (id === known) return
        known = id
        checkSoon()
    })
    app.on('browser-window-focus', () => void door?.front())
    app.on('will-quit', () => door?.stop())
    watchCookies()
}

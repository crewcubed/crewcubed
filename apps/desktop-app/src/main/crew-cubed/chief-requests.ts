// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What Chief wants changed, answered by an admin in a window over the workspace, as the Upgrades window is
// (docs/crew-cubed/designs/chief-approvals.md). The main process asks the Crew Cubed service as the person signed in
// to the main window; the window opens when a request waits, without taking the keyboard.
import { answeredChiefRequestSchema, chiefRequestListSchema, type CoworkerDockState } from '@rerun/contracts'
import { BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'
import { CREW_REQUESTS_EVENTS, CREW_REQUESTS_IPC, CREW_REQUESTS_PAGE } from '../../shared/crew-requests/channels'
import { requestsText } from '../../shared/crew-requests/strings'
import { onDockState } from '../crew-blocks/data'
import { coworkerDockState } from '../coworker-dock'
import { handle } from '../ipc'
import { getMainWindow } from '../main-window'
import { partitionFor, serverOrigin } from '../server'
import { prepareSession } from '../session'
import { LOCAL_ORIGIN } from '../url-policy'
import { knownChiefId } from './chief-identity'
import { answerCall, chiefWorks, isRequestId, isRequestsPage, listCall, nextLook, windowFor } from './chief-requests-model'
import { callCrewService } from './service-call'
import { centredOver } from './upgrades-model'

const PRELOAD = join(import.meta.dirname, '../preload/crew-requests.cjs')
// A Core Crew unpacks on the machine while the service holds the answer.
const ANSWER_TIMEOUT_MS = 130_000
const FAILED = { ok: false, message: null } as const
const signedOut = requestsText('signedOut')

let window: BrowserWindow | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let looking = false
let workspace: string | null = null
let admin = true
let working = false
let waiting: string[] = []
const putOff = new Set<string>()
// The window shows what became of an answer: it closes itself, not the next look.
let answered = false

const open = (): BrowserWindow | null => (window && !window.isDestroyed() ? window : null)
const mainInView = (): BrowserWindow | null => {
    const main = getMainWindow()
    return main && !main.isDestroyed() && main.isVisible() && !main.isMinimized() ? main : null
}

function lookIn(ms: number): void {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void look(), ms)
}

async function look(): Promise<void> {
    if (timer) clearTimeout(timer)
    timer = null
    // Out of view nothing is asked: the window's own events start it again.
    if (looking || !workspace || !mainInView()) return
    looking = true
    const asked = workspace
    try {
        const answer = await callCrewService(listCall, chiefRequestListSchema, { signedOut })
        if (asked !== workspace || !answer.ok) return
        admin = answer.value.admin
        waiting = answer.value.requests.map(request => request.id)
        const next = windowFor(waiting, putOff, !!open())
        if (next === 'open') show()
        if (next === 'refresh') open()?.webContents.send(CREW_REQUESTS_EVENTS.refresh)
        if (next === 'close' && !answered) open()?.close()
    } finally {
        looking = false
        lookIn(asked === workspace ? nextLook(admin, working) : 0)
    }
}

function show(): void {
    const hub = serverOrigin()
    const main = mainInView()
    if (!hub || !main) return
    const partition = partitionFor(hub)
    prepareSession(partition, hub)
    const created = new BrowserWindow({
        ...centredOver(main.getBounds(), 520, 720),
        minWidth: 360,
        minHeight: 480,
        title: requestsText('title'),
        parent: main,
        fullscreenable: false,
        show: false,
        webPreferences: { preload: PRELOAD, partition, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
    })
    const contents = created.webContents
    contents.on('will-navigate', event => event.preventDefault())
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    // Inactive: what the person is typing stays where they type it.
    created.once('ready-to-show', () => created.showInactive())
    created.on('closed', () => {
        if (window !== created) return
        window = null
        answered = false
        // Closed by the person: these requests do not open it again.
        for (const id of waiting) putOff.add(id)
    })
    window = created
    void contents.loadURL(`${LOCAL_ORIGIN}${CREW_REQUESTS_PAGE}`)
}

async function answer(id: unknown, how: 'approve' | 'decline') {
    if (!isRequestId(id)) return FAILED
    answered = true
    const result = await callCrewService(answerCall(id, how), answeredChiefRequestSchema, { signedOut, timeoutMs: ANSWER_TIMEOUT_MS })
    if (result.ok) waiting = waiting.filter(other => other !== id)
    return result
}

function onDock(state: CoworkerDockState): void {
    const key = state?.workspaceKey ?? null
    const works = chiefWorks(state, knownChiefId(key))
    if (key !== workspace) {
        workspace = key
        working = works
        admin = true
        waiting = []
        putOff.clear()
        open()?.close()
        void look()
        return
    }
    if (works === working) return
    working = works
    // A new turn of Chief's: one put off comes back, so asking him about it brings the card up again.
    if (works) putOff.clear()
    // Starting or done: either way something may have changed.
    if (admin) void look()
}

function fromPage(event: IpcMainInvokeEvent): boolean {
    const frame = event.senderFrame
    return !!frame && !frame.isDestroyed() && frame === event.sender.mainFrame && isRequestsPage(frame.url)
}

function on<Args extends unknown[], Result>(channel: string, fallback: Result, handler: (...args: Args) => Result | Promise<Result>): void {
    handle<Args, Result>(channel, ['local'], (event, ...args) => (fromPage(event) ? handler(...args) : fallback))
}

const watched = new WeakSet<BrowserWindow>()

let registered = false

// Called from Rerun's start(): a failure here must never stop the main window from opening.
export function registerCrewRequests(): void {
    if (registered) return
    registered = true
    try {
        on(CREW_REQUESTS_IPC.list, FAILED, () => callCrewService(listCall, chiefRequestListSchema, { signedOut }))
        on(CREW_REQUESTS_IPC.approve, FAILED, (id: unknown) => answer(id, 'approve'))
        on(CREW_REQUESTS_IPC.decline, FAILED, (id: unknown) => answer(id, 'decline'))
        on(CREW_REQUESTS_IPC.later, undefined, () => open()?.close())
        on(CREW_REQUESTS_IPC.close, undefined, () => open()?.close())
        onDockState(state => {
            const main = getMainWindow()
            if (main && !main.isDestroyed() && !watched.has(main)) {
                watched.add(main)
                for (const back of ['focus', 'show', 'restore'] as const) main.on(back as 'focus', () => void ((admin || !timer) && look()))
            }
            onDock(state)
        })
        onDock(coworkerDockState())
    } catch (error) {
        console.error('[crew-requests] not available:', error)
    }
}

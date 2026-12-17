// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The channels of the shell's own Quick Ask, notch island and coworker dock. Each answers its own
// page only (the main frame of a `rerun-shell://app` page at that exact path); the dock and island
// ones then go through Rerun's own handlers, which check the sender is their window. Called once
// from index.ts (a marked line).

import { session as electronSession, type IpcMainInvokeEvent } from 'electron'
import { CREW_SHELL_IPC, type CrewPictures, type CrewShellPage, type IslandAnswerResult, type IslandAsk, type QuickAskChief, type QuickAskSendResult } from '../../../shared/crew-shell/channels'
import { IPC_EVENTS } from '../../../shared/ipc-channels'
import { coworkerDockHandlers, coworkerDockState, toMainWindow } from '../../coworker-dock'
import { handle } from '../../ipc'
import { currentServer, showMainWindow } from '../../main-window'
import { notchIslandHandlers } from '../../notch-island'
import { hideQuickAsk, holdQuickAsk, takePendingQuickAsk } from '../../quick-ask'
import { alsoAllowPictures, cachedPicture, loadPicture } from '../../crew-blocks/pictures'
import { partitionFor } from '../../server'
import { hubSessionFetch } from '../hub-session'
import { resizePicture } from '../picture-resize'
import { cubePicture } from '../cubes'
import { askCoworker, readRequest, sendReply } from './hub-calls'
import { knownChiefId } from '../chief-identity'
import { chiefOf, isCrewShellUrl, pictureAddressesOf, replyBodyOf, workspaceIdOf, type ReadRequest } from './model'

const MAX_READ_REQUESTS = 50

function fromPage(event: IpcMainInvokeEvent, page: CrewShellPage): boolean {
    const frame = event.senderFrame
    return !!frame && !frame.isDestroyed() && frame === event.sender.mainFrame && isCrewShellUrl(frame.url, page)
}

// Registered for `local` senders, and answered for the named page only.
function on<Args extends unknown[], Result>(channel: string, page: CrewShellPage, fallback: Result, handler: (event: IpcMainInvokeEvent, ...args: Args) => Result | Promise<Result>): void {
    handle<Args, Result>(channel, ['local'], (event, ...args) => (fromPage(event, page) ? handler(event, ...args) : fallback))
}

function noteIdOf(value: unknown): string | null {
    return typeof value === 'string' && value ? value.slice(0, 200) : null
}

// The requests the island read, by note: their tool call and options stay here, the page only names
// the note and the answer.
const readRequests = new Map<string, { sessionId: string; request: ReadRequest }>()

function remember(noteId: string, sessionId: string, request: ReadRequest): void {
    readRequests.delete(noteId)
    readRequests.set(noteId, { sessionId, request })
    while (readRequests.size > MAX_READ_REQUESTS) readRequests.delete(readRequests.keys().next().value as string)
}

const PICTURE_TIMEOUT_MS = 15_000

// The crew's pictures as small data: URLs, fetched once through the main window's session (its
// cookie only to the hub) and cached with Crew HQ's.
async function crewPictures(): Promise<CrewPictures> {
    const origin = currentServer()
    if (!origin) return {}
    const addresses = pictureAddressesOf(coworkerDockState(), origin)
    alsoAllowPictures(addresses.values())
    const session = electronSession.fromPartition(partitionFor(origin))
    const fetchPicture = (url: string) => session.fetch(url, { credentials: new URL(url).origin === origin ? 'include' : 'omit', signal: AbortSignal.timeout(PICTURE_TIMEOUT_MS) })
    const pictures: CrewPictures = {}
    await Promise.all(
        [...addresses].map(async ([id, address]) => {
            const sized = cachedPicture(address) ?? (await loadPicture(address, fetchPicture, resizePicture))
            if (sized) pictures[id] = sized.tile128
        }),
    )
    for (const coworker of coworkerDockState()?.coworkers ?? []) {
        const cube = pictures[coworker.id] ? null : cubePicture(coworker.id, coworker.look)
        if (cube) pictures[coworker.id] = cube
    }
    return pictures
}

function quickAskChief(): QuickAskChief {
    const state = coworkerDockState()
    if (!state) return { status: 'no-workspace' }
    const chief = chiefOf(state, knownChiefId(state?.workspaceKey))
    return chief ? { status: 'ready', name: chief.name } : { status: 'no-chief' }
}

async function quickAskSend(text: unknown): Promise<QuickAskSendResult> {
    const origin = currentServer()
    const state = coworkerDockState()
    if (!origin || !state) return { status: 'no-workspace' }
    const chief = chiefOf(state, knownChiefId(state?.workspaceKey))
    if (!chief) return { status: 'no-chief' }
    const result = await askCoworker(hubSessionFetch(origin), origin, workspaceIdOf(state), chief.id, typeof text === 'string' ? text : '')
    if (result.status !== 'sent') return { status: result.status }
    hideQuickAsk()
    toMainWindow(IPC_EVENTS.coworkerDockOpenChat, { agentId: chief.id, sessionId: result.sessionId })
    return { status: 'sent' }
}

async function islandPeek(rawNoteId: unknown): Promise<IslandAsk> {
    const noteId = noteIdOf(rawNoteId)
    const origin = currentServer()
    const state = coworkerDockState()
    const note = noteId ? state?.notes?.find((entry) => entry.id === noteId) : null
    if (!noteId || !origin || !note?.sessionId) return { kind: 'open' }
    const read = await readRequest(hubSessionFetch(origin), origin, workspaceIdOf(state), note.sessionId)
    if (typeof read === 'string') return { kind: 'open' }
    remember(noteId, note.sessionId, read)
    return read.ask
}

async function islandAnswer(rawNoteId: unknown, answer: unknown): Promise<IslandAnswerResult> {
    const noteId = noteIdOf(rawNoteId)
    const origin = currentServer()
    const read = noteId ? readRequests.get(noteId) : undefined
    if (!noteId || !origin || !read || typeof answer !== 'string') return 'failed'
    const body = replyBodyOf(read.request, answer)
    if (!body) return 'failed'
    const result = await sendReply(hubSessionFetch(origin), origin, workspaceIdOf(coworkerDockState()), read.sessionId, body)
    if (result === 'sent' || result === 'answered') readRequests.delete(noteId)
    return result
}

export function registerCrewShell(): void {
    on(CREW_SHELL_IPC.quickAskChief, 'quickAsk', { status: 'no-workspace' } as QuickAskChief, () => quickAskChief())
    on(CREW_SHELL_IPC.quickAskSend, 'quickAsk', { status: 'failed' } as QuickAskSendResult, (_event, text: unknown) => quickAskSend(text))
    on(CREW_SHELL_IPC.quickAskClose, 'quickAsk', undefined, () => hideQuickAsk())
    on(CREW_SHELL_IPC.quickAskHold, 'quickAsk', undefined, (_event, busy: unknown) => holdQuickAsk(busy === true))
    on(CREW_SHELL_IPC.quickAskTakePending, 'quickAsk', null, () => takePendingQuickAsk())
    on(CREW_SHELL_IPC.quickAskOpenApp, 'quickAsk', undefined, () => {
        hideQuickAsk()
        showMainWindow()
    })

    on(CREW_SHELL_IPC.dockGet, 'dock', null, (event) => coworkerDockHandlers.get(event))
    on(CREW_SHELL_IPC.dockPictures, 'dock', {}, () => crewPictures())
    // The height the rail may grow to stays as it is: only its place on the edge moves.
    on(CREW_SHELL_IPC.dockMove, 'dock', undefined, (event, y: unknown) => {
        const view = coworkerDockHandlers.get(event)
        if (view) coworkerDockHandlers.resize(event, { y, maxHeight: view.maxHeight })
    })
    on(CREW_SHELL_IPC.dockOpen, 'dock', undefined, (event, agentId: unknown) => coworkerDockHandlers.open(event, agentId))
    on(CREW_SHELL_IPC.dockOpenNote, 'dock', undefined, (event, noteId: unknown) => coworkerDockHandlers.openNote(event, noteId))
    on(CREW_SHELL_IPC.dockMarkRead, 'dock', undefined, (event, noteId: unknown) => coworkerDockHandlers.markRead(event, noteId))
    on(CREW_SHELL_IPC.dockShowMenu, 'dock', undefined, (event, agentId: unknown) => coworkerDockHandlers.showMenu(event, agentId))
    on(CREW_SHELL_IPC.dockSetCollapsed, 'dock', undefined, (event, collapsed: unknown) => coworkerDockHandlers.setCollapsed(event, collapsed))
    on(CREW_SHELL_IPC.dockSetRegions, 'dock', undefined, (event, interactive: unknown, rects: unknown) => coworkerDockHandlers.setRegions(event, interactive, rects))
    on(CREW_SHELL_IPC.dockCreate, 'dock', undefined, (event) => coworkerDockHandlers.create(event))

    on(CREW_SHELL_IPC.islandGet, 'island', null, (event) => notchIslandHandlers.get(event))
    on(CREW_SHELL_IPC.islandPictures, 'island', {}, () => crewPictures())
    on(CREW_SHELL_IPC.islandSetInteractive, 'island', undefined, (event, interactive: unknown) => notchIslandHandlers.setInteractive(event, interactive))
    on(CREW_SHELL_IPC.islandOpen, 'island', undefined, (event, agentId: unknown) => notchIslandHandlers.open(event, agentId))
    on(CREW_SHELL_IPC.islandOpenNote, 'island', undefined, (event, noteId: unknown) => notchIslandHandlers.openNote(event, noteId))
    on(CREW_SHELL_IPC.islandMarkRead, 'island', undefined, (event, noteId: unknown) => notchIslandHandlers.markRead(event, noteId))
    on(CREW_SHELL_IPC.islandAsk, 'island', undefined, (event) => notchIslandHandlers.ask(event))
    on(CREW_SHELL_IPC.islandPeek, 'island', { kind: 'open' } as IslandAsk, (_event, noteId: unknown) => islandPeek(noteId))
    on(CREW_SHELL_IPC.islandAnswer, 'island', 'failed' as IslandAnswerResult, (_event, noteId: unknown, answer: unknown) => islandAnswer(noteId, answer))
}

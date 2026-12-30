// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Wires Crew HQ into the app: the Window menu item, the view inside the main window, its channels,
// and the reads that keep its building current. Called once from index.ts (a marked line).

import { Menu, session as electronSession, powerMonitor, type MenuItemConstructorOptions } from 'electron'
import { pickHidesPicture } from '@rerun/contracts'
import { blocksStrings } from '../../shared/crew-blocks/strings'
import type { Snapshot, WindowState, WindowStatus } from '../../shared/crew-blocks/types'
import { dividerAt, dividerOf, viewOf, withDivider, withView, type CrewView, type ViewStatus } from '../../shared/crew-blocks/views'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import { HQ_SEASONAL_THEMES_KEY, hqSeasonalThemesOn } from '@rerun/contracts'
import { currentServer, getMainWindow, showMainWindow } from '../main-window'
import { shellLocale } from '../messages'
import { partitionFor } from '../server'
import { learnChief } from '../crew-cubed/chief-identity'
import { hasChiefOfStaff, hubGet, latestDockState, onDockState, readAgents, readBoxes, resolveWorkspace, snapshotFrom, withMoods, workspaceNameOf, type HubFetcher, type ListedAgent } from './data'
import { HandoffTracker } from './handoffs'
import { readConversationsOverview } from '../crew-cubed/conversations-overview'
import { CREW_BLOCKS_EVENTS, registerBlocksIpc } from './ipc'
import { allowPictures, cachedPicture, forgetPictures, loadPicture, pictureFailed } from './pictures'
import { cubeIndexFor, cubePicture } from '../crew-cubed/cubes'
import { customCubeCodeFor, learnCustomCubes } from '../crew-cubed/custom-cubes'
import { resizePicture } from '../crew-cubed/picture-resize'
import { overviewClock, townClock } from './schedule'
import { createCampusView, type CampusView } from './window'
import { hubSessionFetch } from '../crew-cubed/hub-session'
import { readViews, writeViews } from '../crew-cubed/views-store'
import { createBar, type Bar } from './bar'
import { collabAllowed, collabShown, hideCollab, registerCollab, showCollab } from '../crew-cubed/collab'

let campus: CampusView | null = null
let bar: Bar | null = null
// The divider while it is dragged: saved when the drag ends.
let draggedDivider: number | null = null
// Crew HQ view is brought back once per sign-in, when the main page first publishes its crew.
let restoredFor: string | null = null
let windowOrigin: string | null = null
let snapshot: Snapshot | null = null
let listed: ListedAgent[] = []
let workspaceId: string | null = null
let pending = 0
let timer: ReturnType<typeof setTimeout> | null = null
let readingTown = false
let readingOverview = false
let tracker = new HandoffTracker()
let town = townClock()
let overview = overviewClock()

const resize = resizePicture

function live(): CampusView | null {
    return campus && !campus.contents.isDestroyed() && !campus.main.isDestroyed() ? campus : null
}

function state(): WindowState {
    return live()?.state() ?? 'hidden'
}

function destroyCampus(): void {
    const current = campus
    campus = null
    if (timer) clearTimeout(timer)
    timer = null
    current?.destroy()
}

function hideCampus(): void {
    live()?.hide()
}

function liveBar(): Bar | null {
    return bar && !bar.contents.isDestroyed() && !bar.main.isDestroyed() ? bar : null
}

function wantedView(): CrewView {
    return viewOf(readViews(), currentServer())
}

function viewStatus(): ViewStatus {
    return { view: collabShown() ? 'collab' : live()?.shown() ? 'board' : 'conversation', split: live()?.split() === true, ...(collabAllowed() && { collab: true }) }
}

function pushView(): void {
    const status = viewStatus()
    liveBar()?.widen(status.collab === true)
    live()?.contents.send(CREW_BLOCKS_EVENTS.view, status)
    liveBar()?.contents.send(CREW_BLOCKS_EVENTS.view, status)
}

function remember(view: CrewView): void {
    const origin = currentServer()
    if (origin && viewOf(readViews(), origin) !== view) writeViews(withView(readViews(), origin, view))
}

// Conversation view: Crew HQ put away and the main page given its whole window back.
function showConversation(): void {
    remember('conversation')
    hideCollab()
    hideCampus()
    pushView()
}

function dragDivider(screenX: number, done: boolean): void {
    const current = live()
    const origin = currentServer()
    if (!current || !origin) return
    const content = current.main.getContentBounds()
    draggedDivider = dividerAt(screenX - content.x, content.width)
    if (done) {
        writeViews(withDivider(readViews(), origin, draggedDivider))
        draggedDivider = null
    }
    current.relayout()
}

// The bar belongs to the main window of a signed-in workspace: no crew published, no bar.
function syncBar(): void {
    const main = getMainWindow()
    const origin = currentServer()
    const wanted = !!main && !!origin && !!latestDockState()
    const current = liveBar()
    if (current && (!wanted || current.main !== main || origin !== windowOriginOfBar)) {
        current.destroy()
        bar = null
    }
    if (!wanted || !main || !origin) return
    if (!liveBar()) {
        const created = createBar(main, origin)
        bar = created
        windowOriginOfBar = origin
        main.once('closed', () => {
            if (bar === created) bar = null
        })
    }
    liveBar()?.show()
    liveBar()?.widen(collabAllowed())
}

let windowOriginOfBar: string | null = null

const READ_TIMEOUT_MS = 15_000

function fetcherFor(origin: string): HubFetcher {
    return hubSessionFetch(origin)
}

// The snapshot as the window gets it: picture addresses swapped for the data: URLs already loaded,
// null while one loads; an agent with no picture, or whose picture failed, wears its cube.
function forWindow(current: Snapshot | null): Snapshot | null {
    if (!current) return null
    return {
        ...current,
        pending,
        agents: current.agents.map((agent) => {
            // [CREW-CUBED] A picked cube over a library picture, body and limbs alike (Jason, 2026-12-17).
            const shown = agent.pictureUrl && !pickHidesPicture(agent.look) ? agent.pictureUrl : null
            const sized = shown ? cachedPicture(shown) : null
            const customCube = shown ? customCubeCodeFor(agent.look) : null
            if (sized) return { ...agent, pictureUrl: sized.card256, pictureTile: sized.tile128, cube: null, customCube, ...(customCube && { pictureKind: 'cutout' as const }) }
            if (customCube) return { ...agent, pictureUrl: null, pictureTile: null, cube: null, customCube, pictureKind: 'cutout' }
            const cube = shown && !pictureFailed(shown) ? null : cubePicture(agent.id, agent.look)
            return { ...agent, pictureUrl: cube, pictureTile: cube, pictureKind: cube ? 'cutout' : 'buddy', cube: cube ? cubeIndexFor(agent.id, agent.look) : null }
        }),
    }
}

let pushQueued = false

// Several changes in one tick (moods, then pending, then pictures) go out as one message.
function push(): void {
    if (pushQueued || !live()) return
    pushQueued = true
    setImmediate(() => {
        pushQueued = false
        live()?.contents.send(CREW_BLOCKS_EVENTS.snapshot, forWindow(snapshot))
    })
}

// Seasonal themes: the customer's choice is the web app's own (Rerun's holiday theme switch, kept in the
// main page's storage as `rerun.holiday-theme`). Read again each time the window status goes out; a change
// sends the status once more. Read only on the web app's own pages (a sign-in or one of our pages has no
// choice in its storage); until a first read, null: no hat, so a customer who switched it off never sees one.
let seasonalThemes: boolean | null = null
let readingSeasonal = false
function readSeasonalThemes(): void {
    const main = getMainWindow()
    const origin = currentServer()
    if (readingSeasonal || !main || main.isDestroyed() || !origin || !main.webContents.getURL().startsWith(origin)) return
    readingSeasonal = true
    main.webContents
        .executeJavaScript(`(() => { try { return localStorage.getItem(${JSON.stringify(HQ_SEASONAL_THEMES_KEY)}) } catch { return undefined } })()`)
        .then((stored: unknown) => {
            if (stored === undefined || (stored !== null && typeof stored !== 'string')) return
            const next = hqSeasonalThemesOn(stored)
            if (next === seasonalThemes) return
            seasonalThemes = next
            live()?.contents.send(CREW_BLOCKS_EVENTS.windowStatus, windowStatus())
        })
        .catch(() => {})
        .finally(() => {
            readingSeasonal = false
        })
}

const windowStatus = (): WindowStatus => ({ state: state(), onBattery: powerMonitor.isOnBatteryPower(), seasonalThemes })

function pushWindowStatus(): void {
    live()?.contents.send(CREW_BLOCKS_EVENTS.windowStatus, windowStatus())
    readSeasonalThemes()
}

function withNote(note: Snapshot['note']): false {
    snapshot = snapshot && note === 'unreachable' ? { ...snapshot, note } : { workspaceId: workspaceId ?? '', workspaceName: null, boxes: [], agents: [], chief: null, pending: 0, fetchedAt: new Date().toISOString(), note }
    push()
    return false
}

async function loadPictures(origin: string): Promise<void> {
    const addresses = (snapshot?.agents ?? []).map((agent) => agent.pictureUrl).filter((url): url is string => !!url)
    allowPictures(addresses)
    const session = electronSession.fromPartition(partitionFor(origin))
    const missing = addresses.filter((address) => !cachedPicture(address))
    if (missing.length === 0) return
    // The session's cookies go only to the hub itself, never to another picture host.
    const fetchPicture = (url: string) => session.fetch(url, { credentials: new URL(url).origin === origin ? 'include' : 'omit', signal: AbortSignal.timeout(READ_TIMEOUT_MS) })
    await Promise.all(missing.map((address) => loadPicture(address, fetchPicture, resize)))
    push()
}

async function readTownOnce(): Promise<boolean> {
    const origin = currentServer()
    if (!origin) return withNote('signed-out')
    // The main window moved to another server: the view still holds the old one's session.
    if (origin !== windowOrigin) {
        destroyCampus()
        return false
    }
    const fetcher = fetcherFor(origin)
    const dock = latestDockState()
    const workspaces = await hubGet(fetcher, origin, '/api/v1/workspaces', null)
    if (workspaces.status === 'signed-out') return withNote('signed-out')
    if (workspaces.status === 'failed') return withNote('unreachable')
    // No dock data (a reload, a page of its own): keep the workspace already shown if it's still listed.
    const id = resolveWorkspace(dock?.workspaceKey ?? workspaceId, workspaces.body)
    if (!id) return withNote('no-workspace')
    if (id !== workspaceId) {
        forgetPictures()
        tracker = new HandoffTracker()
        pending = 0
    }
    workspaceId = id
    const [boxes, agents, me] = await Promise.all([hubGet(fetcher, origin, '/api/v1/boxes', id), hubGet(fetcher, origin, '/api/v1/agents', id), hubGet(fetcher, origin, '/api/v1/me', id)])
    if (boxes.status === 'signed-out' || agents.status === 'signed-out') return withNote('signed-out')
    if (boxes.status !== 'ok' || agents.status !== 'ok') return withNote('unreachable')
    listed = readAgents(agents.body)
    learnChief(dock?.workspaceKey ?? id, listed) // [CREW-CUBED] a renamed Chief
    snapshot = snapshotFrom(id, workspaceNameOf(workspaces.body, id), readBoxes(boxes.body), listed, dock, origin, pending, hasChiefOfStaff(me.status === 'ok' ? me.body : null))
    push()
    void loadPictures(origin)
    learnCustomCubes(snapshot.agents.map((agent) => agent.look), push)
    return true
}

async function readOverviewOnce(): Promise<boolean> {
    const origin = currentServer()
    if (!origin || origin !== windowOrigin || !workspaceId) return false
    const answer = await readConversationsOverview(origin, workspaceId)
    if (answer.status !== 'ok') return false
    const { rows, pending: waiting } = answer.overview
    const handoffs = tracker.next(rows, new Set(listed.map((agent) => agent.id)), Date.now())
    if (waiting !== pending) {
        pending = waiting
        push()
    }
    if (handoffs.length > 0) live()?.contents.send(CREW_BLOCKS_EVENTS.handoffs, handoffs)
    return true
}

async function readTown(): Promise<void> {
    if (readingTown || !live()) return
    readingTown = true
    town.started(Date.now())
    try {
        town.finished(await readTownOnce())
    } catch {
        town.finished(false)
    } finally {
        readingTown = false
        schedule()
    }
}

// A look was changed outside the page: Crew HQ shows it without waiting for its next read.
export function readCrewAgain(): void {
    if (live() && state() !== 'hidden') void readTown()
}

async function readConversations(): Promise<void> {
    if (readingOverview || !live() || !workspaceId) return
    readingOverview = true
    overview.started(Date.now())
    try {
        overview.finished(await readOverviewOnce())
    } catch {
        overview.finished(false)
    } finally {
        readingOverview = false
        schedule()
    }
}

function schedule(): void {
    if (timer) clearTimeout(timer)
    timer = null
    const now = Date.now()
    if (!live() || state() === 'hidden') return
    if (town.due(state(), now)) return void readTown()
    if (workspaceId && overview.due(state(), now)) return void readConversations()
    const wait = Math.min(town.msUntilDue(now), workspaceId ? overview.msUntilDue(now) : Number.POSITIVE_INFINITY)
    timer = setTimeout(schedule, Math.max(wait, 250))
}

function onWindowChange(): void {
    pushWindowStatus()
    pushView()
    if (state() === 'front' && town.mayTrigger('front', Date.now())) return void readTown()
    schedule()
}

function onDock(): void {
    syncBar()
    const origin = currentServer()
    if (!latestDockState()) {
        restoredFor = null
        // Without the switch there would be no way out of Collab.
        hideCollab()
    } else if (origin && restoredFor !== origin) {
        restoredFor = origin
        // Put back as the page comes back, never brought forward: a reload in the background is not a click
        // (Jason, 2026-12-17: the app jumped in front of other apps).
        if (wantedView() === 'board' && !live()?.shown()) showBoard({ raise: false })
        else if (wantedView() === 'collab' && !collabShown()) showCollabView()
    }
    if (!live() || state() === 'hidden') return
    const dock = latestDockState()
    // Another workspace, or none: read the town again. Same workspace: only the moods change.
    if (!dock || (dock.workspaceKey && dock.workspaceKey !== workspaceId) || !snapshot) return void readTown()
    snapshot = withMoods(snapshot, listed, dock)
    push()
    if (overview.mayTrigger(state(), Date.now())) void readConversations()
}

// Crew HQ view on, or back to Conversation view when it is on.
export function toggleCrewBlocks(): void {
    if (live()?.shown()) return showConversation()
    showBoard()
}

// Shows Crew HQ inside the main window: beside the chat when the window is wide enough.
function showBoard({ raise = true }: { raise?: boolean } = {}): void {
    const current = live()
    remember('board')
    hideCollab()
    if (raise) showMainWindow()
    const main = getMainWindow()
    const origin = currentServer()
    if (!main || !origin) return
    if (current && current.main === main && origin === windowOrigin) {
        current.show()
        liveBar()?.raise()
        return pushView()
    }
    destroyCampus()
    if (origin !== windowOrigin) forgetPictures()
    windowOrigin = origin
    town = townClock()
    overview = overviewClock()
    // A new view starts from nothing: never another server's or an earlier session's town.
    snapshot = null
    listed = []
    workspaceId = null
    pending = 0
    tracker = new HandoffTracker()
    const created = createCampusView(main, origin, onWindowChange, {
        board: () => wantedView() === 'board',
        divider: () => draggedDivider ?? dividerOf(readViews(), currentServer()),
        onDismissed: () => remember('conversation'),
    })
    campus = created
    main.once('closed', () => {
        if (campus === created) destroyCampus()
    })
    created.show()
    liveBar()?.raise()
    pushView()
}

function showCollabView(): void {
    if (!showCollab()) return
    remember('collab')
    hideCampus()
    liveBar()?.raise()
    pushView()
}

// Whoever is signed in may use Collab, or may not any more.
function onCollab(): void {
    if (collabAllowed() && wantedView() === 'collab' && !collabShown()) return showCollabView()
    pushView()
}

// Called while Rerun builds its menu: on any failure the menu simply has no Crew HQ item.
export function crewBlocksMenuItems(): MenuItemConstructorOptions[] {
    try {
        return [{ type: 'separator' }, { id: 'crew-blocks', label: blocksStrings(shellLocale()).menu, accelerator: 'CmdOrCtrl+Shift+B', click: toggleCrewBlocks }]
    } catch {
        return []
    }
}

// The menu is built once, before anybody knows who leads the workspace.
function nameMenuItem(): void {
    const item = Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')
    const label = blocksStrings(shellLocale()).menu
    if (item && item.label !== label) item.label = label
}

let registered = false

// Called from Rerun's start(): a failure here must never stop the main window from opening.
export function registerCrewBlocks(): void {
    if (registered) return
    registered = true
    try {
        wire()
    } catch (error) {
        console.error('[crew-campus] not available:', error)
    }
}

function wire(): void {
    registerBlocksIpc(() => live()?.contents ?? null, () => liveBar()?.contents ?? null, {
        snapshot: () => forWindow(snapshot),
        locale: () => shellLocale(),
        showMain: () => {
            showConversation()
            showMainWindow()
        },
        // Beside the chat, Crew HQ stays and the chat opens next to it; over the chat, it gives way.
        openAgent: (agentId) => {
            if (!live()?.split()) showConversation()
            showMainWindow()
            getMainWindow()?.webContents.send(IPC_EVENTS.coworkerDockOpen, agentId)
        },
        view: viewStatus,
        windowStatus,
        setView: (view) => (view === 'board' ? showBoard() : view === 'collab' ? showCollabView() : showConversation()),
        dragDivider,
    })
    registerCollab(onCollab, showConversation)
    onDockState(onDock)
    onDockState(nameMenuItem)
    powerMonitor.on('on-battery', pushWindowStatus)
    powerMonitor.on('on-ac', pushWindowStatus)
}

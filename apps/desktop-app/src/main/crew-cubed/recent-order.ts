// [CREW-CUBED] Recent order of the Conversation list (docs/crew-cubed/conversation-order.md). Added by
// Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The main process side of the page's Recent | Dept. switch (recent-list-script.ts): it reads the newest
// conversation of each Crew Member from the hub, orders them, sends the page the rows, and opens the
// Crew Member a row's click names, the way the coworker dock does.

import { bestEffort, type CoworkerDockCoworker } from '@rerun/contracts'
import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { CREW_CUBED_PAGE_IPC, type ListOrder } from '../../shared/crew-shell/channels'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import type { Overview } from '../crew-blocks/handoffs'
import { onDockState } from '../crew-blocks/data'
import { toMainWindow } from '../coworker-dock'
import { getMainWindow } from '../main-window'
import { serverOrigin } from '../server'
import { onConversationsOverview, readConversationsOverview } from './conversations-overview'
import { coworkerCubes, coworkerPictures } from './portrait-cubes'
import { isMainPage, recentOrder, shortAge, type RecentRow } from './recent-order-model'
import { knownChiefId, onChiefLearnt } from './chief-identity'

const REFRESH_MS = 30_000

let order: ListOrder = 'dept'
let shown: { workspace: string; coworkers: readonly CoworkerDockCoworker[] } | null = null
let overview: { workspace: string; rows: Overview['rows'] } | null = null
let triedAt = 0
let reading = false
let timer: NodeJS.Timeout | null = null

function fromMainPage(event: IpcMainInvokeEvent): boolean {
    return isMainPage(event.sender, getMainWindow()?.webContents, serverOrigin())
}

function rowsFor(workspace: string): (RecentRow & { age: string; cube: number | null; picture: string | null })[] {
    if (!shown || shown.workspace !== workspace) return []
    const cubes = coworkerCubes()
    const pictures = coworkerPictures()
    const now = Date.now()
    const known = overview?.workspace === workspace ? overview.rows : []
    return recentOrder(shown.coworkers, known, knownChiefId(workspace)).map((row) => ({ ...row, age: shortAge(row.updatedAt, now), cube: cubes[row.id] ?? null, picture: pictures[row.id] ?? null }))
}

export function tellPageRecent(contents: WebContents | undefined = getMainWindow()?.webContents): void {
    if (!contents || contents.isDestroyed() || !shown) return
    if (!isMainPage(contents, getMainWindow()?.webContents, serverOrigin())) return
    const payload = { workspace: shown.workspace, rows: rowsFor(shown.workspace) }
    bestEffort(contents.executeJavaScript(`window.__crewCubedRecent?.(${JSON.stringify(payload)})`, true), 'crew-cubed recent order')
}

async function refresh(): Promise<void> {
    const origin = serverOrigin()
    if (reading || !origin || !shown) return
    reading = true
    triedAt = Date.now()
    try {
        // A failure keeps the last order; a later dock change or the timer tries again.
        await readConversationsOverview(origin, shown.workspace)
    } finally {
        reading = false
    }
}

// At most one read every 30 s, failed ones included, and only while the page shows Recent.
function due(): boolean {
    if (order !== 'recent' || !shown) return false
    return overview?.workspace !== shown.workspace || Date.now() - triedAt >= REFRESH_MS
}

function schedule(): void {
    if (timer) clearTimeout(timer)
    timer = null
    if (order !== 'recent') return
    timer = setTimeout(() => {
        const window = getMainWindow()
        if (window && window.isVisible() && !window.isMinimized() && due()) void refresh()
        schedule()
    }, REFRESH_MS)
}

onDockState((state) => {
    if (!state?.workspaceKey) return
    if (shown?.workspace !== state.workspaceKey) { overview = null; triedAt = 0 }
    shown = { workspace: state.workspaceKey, coworkers: state.coworkers }
    tellPageRecent()
    if (due()) void refresh()
})

onConversationsOverview((workspace, read) => {
    overview = { workspace, rows: read.rows }
    if (shown?.workspace === workspace) tellPageRecent()
})

ipcMain.handle(CREW_CUBED_PAGE_IPC.open, (event, agentId: unknown) => {
    if (!fromMainPage(event) || typeof agentId !== 'string' || !agentId) return
    toMainWindow(IPC_EVENTS.coworkerDockOpen, agentId.slice(0, 100))
})

ipcMain.handle(CREW_CUBED_PAGE_IPC.listOrder, (event, wanted: unknown) => {
    if (!fromMainPage(event)) return
    order = wanted === 'recent' ? 'recent' : 'dept'
    if (due()) void refresh()
    schedule()
})

onChiefLearnt(() => tellPageRecent())

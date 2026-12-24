// [CREW-CUBED] Pins that follow the person (docs/crew-cubed/conversation-order.md, step 4). Added by
// Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The main process reads and saves the person's pins through the Crew Cubed service, as the person:
// the hub's own session token, read from the main window's cookies and sent the way the phone sends it.
// It tells the page script what to draw and applies the page's Pin, Unpin and reorder.

import { applyPinChange, bestEffort, CREW_CUBED_SERVICE_HEADERS, pinListSchema, type CoworkerDockCoworker, type PinChange, type PinList } from '@rerun/contracts'
import { app, ipcMain, session as electronSession, type WebContents } from 'electron'
import { CREW_CUBED_PAGE_IPC } from '../../shared/crew-shell/channels'
import { onDockState } from '../crew-blocks/data'
import { getMainWindow } from '../main-window'
import { partitionFor, serverOrigin } from '../server'
import { coworkerCubes, coworkerPictures } from './portrait-cubes'
import { isMainPage } from './recent-order-model'
import { accessTokenOf, pinnedRows, pinsServiceFor } from './pins-model'
import { knownChiefId, onChiefLearnt } from './chief-identity'

const SERVICE_TIMEOUT_MS = 10_000
const TRIES = 3

type Answer = { status: 'ok'; list: PinList } | { status: 'changed' } | { status: 'failed' }

let shown: { workspace: string; coworkers: readonly CoworkerDockCoworker[] } | null = null
let stored: { workspace: string; list: PinList } | null = null
let pending: PinChange[] = []
let saving: Promise<void> = Promise.resolve()

// What the person sees: the stored list with the changes not saved yet.
const shownPins = (list: PinList): string[] => pending.reduce(applyPinChange, list.pins)

function serviceOrigin(): { hub: string; service: string } | null {
    const hub = serverOrigin()
    const service = hub ? pinsServiceFor(hub, process.env.CREW_CUBED_SERVICE_URL) : null
    return hub && service ? { hub, service } : null
}

async function call(method: 'GET' | 'PUT', workspace: string, body?: PinList): Promise<Answer> {
    const origins = serviceOrigin()
    if (!origins || !/^\d+$/.test(workspace)) return { status: 'failed' }
    const session = electronSession.fromPartition(partitionFor(origins.hub))
    const token = accessTokenOf(await session.cookies.get({ url: origins.hub }))
    if (!token) return { status: 'failed' }
    const res = await fetch(`${origins.service}/v1/pins`, {
        method,
        headers: { authorization: `Bearer ${token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: workspace, [CREW_CUBED_SERVICE_HEADERS.timeZone]: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(body ? { 'content-type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(SERVICE_TIMEOUT_MS),
    }).catch(() => null)
    if (!res) return { status: 'failed' }
    if (res.status === 409) return { status: 'changed' }
    if (!res.ok) {
        console.warn(`[crew-cubed pins] ${method} answered ${res.status}`)
        return { status: 'failed' }
    }
    const list = pinListSchema.safeParse(await res.json().catch(() => null))
    return list.success ? { status: 'ok', list: list.data } : { status: 'failed' }
}

export function tellPagePins(contents: WebContents | undefined = getMainWindow()?.webContents): void {
    if (!contents || contents.isDestroyed() || !shown) return
    if (!isMainPage(contents, getMainWindow()?.webContents, serverOrigin())) return
    const cubes = coworkerCubes()
    const pictures = coworkerPictures()
    const pins = stored?.workspace === shown.workspace ? shownPins(stored.list) : []
    const rows = pinnedRows(shown.coworkers, pins, knownChiefId(shown.workspace)).map(row => ({ ...row, cube: cubes[row.id] ?? null, picture: pictures[row.id] ?? null }))
    const payload = { workspace: shown.workspace, ready: stored?.workspace === shown.workspace, rows }
    bestEffort(contents.executeJavaScript(`window.__crewCubedPins?.(${JSON.stringify(payload)})`, true), 'crew-cubed pins')
}

async function load(workspace: string): Promise<void> {
    const answer = await call('GET', workspace)
    if (shown?.workspace !== workspace) return
    const older = answer.status === 'ok' && stored?.workspace === workspace && answer.list.version < stored.list.version
    if (answer.status === 'ok' && !older) stored = { workspace, list: answer.list }
    tellPagePins()
}

// Shown at once, then saved one after another; each save applies its change on the newest stored list,
// read again when another device saved first. When a save cannot be made, the stored list is read again.
function change(pinChange: PinChange): void {
    if (!shown || stored?.workspace !== shown.workspace) return
    const workspace = shown.workspace
    pending.push(pinChange)
    tellPagePins()
    saving = saving.then(async () => {
        let saved = false
        for (let attempt = 0; attempt < TRIES && !saved; attempt++) {
            const base = stored?.workspace === workspace ? stored.list : null
            if (!base) break
            const answer = await call('PUT', workspace, { pins: applyPinChange(base.pins, pinChange), version: base.version })
            if (answer.status === 'ok') {
                stored = { workspace, list: answer.list }
                saved = true
            } else if (answer.status === 'changed') {
                const fresh = await call('GET', workspace)
                if (fresh.status !== 'ok') break
                stored = { workspace, list: fresh.list }
            } else break
        }
        pending = pending.filter(entry => entry !== pinChange)
        if (saved) tellPagePins()
        else await load(workspace)
    })
}

onDockState(state => {
    if (!state?.workspaceKey) return
    const workspace = state.workspaceKey
    const switched = shown?.workspace !== workspace
    if (switched) pending = []
    shown = { workspace, coworkers: state.coworkers }
    tellPagePins()
    if (switched) void load(workspace)
})

// Another device may have changed them: read again when the person comes back to the window.
app.on('browser-window-focus', (_event, window) => {
    if (shown && window === getMainWindow()) void load(shown.workspace)
})

const fromMainPage = (event: Electron.IpcMainInvokeEvent) => isMainPage(event.sender, getMainWindow()?.webContents, serverOrigin())
const agentIdOf = (value: unknown) => (typeof value === 'string' && value.length > 0 && value.length <= 64 ? value : null)

ipcMain.handle(CREW_CUBED_PAGE_IPC.pin, (event, id: unknown) => {
    const agentId = agentIdOf(id)
    if (fromMainPage(event) && agentId) change({ kind: 'pin', id: agentId })
})

ipcMain.handle(CREW_CUBED_PAGE_IPC.unpin, (event, id: unknown) => {
    const agentId = agentIdOf(id)
    if (fromMainPage(event) && agentId) change({ kind: 'unpin', id: agentId })
})

ipcMain.handle(CREW_CUBED_PAGE_IPC.orderPins, (event, ids: unknown) => {
    if (!fromMainPage(event) || !Array.isArray(ids)) return
    const order = ids.map(agentIdOf).filter((id): id is string => id !== null)
    change({ kind: 'order', ids: order })
})

onChiefLearnt(() => tellPagePins())

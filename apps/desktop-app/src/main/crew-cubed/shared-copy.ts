// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Share links on our own address on the desktop (docs/crew-cubed/designs/own-add-a-copy.md):
// - the window a share link's page opens (crew-cubed://open/share/<code>): the shared Crew Member's card and
//   Add to a Dept., over the workspace, as the Upgrades window is;
// - the hosted page's Share (Rerun's dialog, share-link-script.ts): the link it made, put on our address.
import { addedShareSchema, crewMemberShareSchema, deptListSchema, shareCardSchema } from '@rerun/contracts'
import { BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'
import { CREW_SHARED_COPY_EVENTS, CREW_SHARED_COPY_IPC, CREW_SHARED_COPY_PAGE } from '../../shared/crew-shared-copy/channels'
import { sharedCopyText } from '../../shared/crew-shared-copy/strings'
import { CREW_CUBED_PAGE_IPC } from '../../shared/crew-shell/channels'
import { handle } from '../ipc'
import { getMainWindow } from '../main-window'
import { partitionFor, serverOrigin } from '../server'
import { prepareSession } from '../session'
import { LOCAL_ORIGIN } from '../url-policy'
import { isMainPage } from './recent-order-model'
import { callCrewService } from './service-call'
import { addCall, deptsCall, isRerunShareToken, isSharedCopyPage, isShareCode, readCardCall, wrapCall } from './shared-copy-model'
import { centredOver } from './upgrades-model'

const PRELOAD = join(import.meta.dirname, '../preload/crew-shared-copy.cjs')
// A first copy unpacks the snapshot on the machine, as the service's own wait does.
const ADD_TIMEOUT_MS = 130_000
const FAILED = { ok: false, message: null } as const
const signedOut = sharedCopyText('signedOut')

let window: BrowserWindow | null = null
let code: string | null = null

function fromPage(event: IpcMainInvokeEvent): boolean {
    const frame = event.senderFrame
    return !!frame && !frame.isDestroyed() && frame === event.sender.mainFrame && isSharedCopyPage(frame.url)
}

function on<Args extends unknown[], Result>(channel: string, fallback: Result, handler: (...args: Args) => Result | Promise<Result>): void {
    handle<Args, Result>(channel, ['local'], (event, ...args) => (fromPage(event) ? handler(...args) : fallback))
}

export function openSharedCopy(next: string): void {
    if (!isShareCode(next)) return
    code = next
    if (window && !window.isDestroyed()) {
        window.webContents.send(CREW_SHARED_COPY_EVENTS.refresh)
        window.show()
        window.focus()
        return
    }
    const hub = serverOrigin()
    if (!hub) return
    const partition = partitionFor(hub)
    prepareSession(partition, hub)
    const main = getMainWindow()
    const created = new BrowserWindow({
        ...centredOver(main && !main.isDestroyed() ? main.getBounds() : null, 480, 720),
        minWidth: 360,
        minHeight: 480,
        title: sharedCopyText('title'),
        parent: main ?? undefined,
        fullscreenable: false,
        show: false,
        webPreferences: { preload: PRELOAD, partition, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
    })
    const contents = created.webContents
    contents.on('will-navigate', event => event.preventDefault())
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    created.once('ready-to-show', () => created.show())
    created.on('closed', () => {
        if (window === created) window = null
    })
    window = created
    void contents.loadURL(`${LOCAL_ORIGIN}${CREW_SHARED_COPY_PAGE}`)
}

async function readCard() {
    return code ? callCrewService(readCardCall(code), shareCardSchema, { signedOut }) : FAILED
}

async function readDepts() {
    const answer = await callCrewService(deptsCall, deptListSchema, { signedOut })
    return answer.ok ? { ok: true as const, value: answer.value.depts } : answer
}

async function add(deptId: unknown) {
    if (!code || typeof deptId !== 'string' || !deptId || deptId.length > 64) return FAILED
    return callCrewService(addCall(code, deptId), addedShareSchema, { signedOut, timeoutMs: ADD_TIMEOUT_MS })
}

// Rerun's Share dialog showed its link: the same link on our address, or null to leave Rerun's in place.
async function ourShareLink(rerunToken: unknown): Promise<string | null> {
    if (!isRerunShareToken(rerunToken)) return null
    const answer = await callCrewService(wrapCall(rerunToken), crewMemberShareSchema, { signedOut })
    return answer.ok ? answer.value.url : null
}

let registered = false

// Called from Rerun's start(): a failure here must never stop the main window from opening.
export function registerCrewSharedCopy(): void {
    if (registered) return
    registered = true
    try {
        on(CREW_SHARED_COPY_IPC.card, FAILED, () => readCard())
        on(CREW_SHARED_COPY_IPC.depts, FAILED, () => readDepts())
        on(CREW_SHARED_COPY_IPC.add, FAILED, (deptId: unknown) => add(deptId))
        on(CREW_SHARED_COPY_IPC.close, undefined, () => {
            if (window && !window.isDestroyed()) window.close()
        })
        ipcMain.handle(CREW_CUBED_PAGE_IPC.ourShareLink, (event, rerunToken: unknown) => (isMainPage(event.sender, getMainWindow()?.webContents, serverOrigin()) ? ourShareLink(rerunToken) : null))
    } catch (error) {
        console.error('[crew-shared-copy] not available:', error)
    }
}

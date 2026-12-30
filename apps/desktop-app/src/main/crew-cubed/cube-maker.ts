// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The window where a customer makes a cube of their own (docs/crew-cubed/designs/custom-cubes.md), opened from the hosted
// page's picture picker (make-cube-script.ts). The service draws the picture and gives it to the hub as the person.
import { customCubeOf, savedCustomCubeSchema } from '@rerun/contracts'
import { BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'
import { CREW_CUBE_MAKER_EVENTS, CREW_CUBE_MAKER_IPC, CREW_CUBE_MAKER_PAGE, type CubeWearer } from '../../shared/crew-cube-maker/channels'
import { CUBE_MAKER_STRINGS } from '../../shared/crew-cube-maker/strings'
import { CREW_CUBED_PAGE_IPC } from '../../shared/crew-shell/channels'
import type { UpgradesResult } from '../../shared/crew-upgrades/channels'
import { coworkerDockState } from '../coworker-dock'
import { readCrewAgain } from '../crew-blocks/register'
import { handle } from '../ipc'
import { getMainWindow } from '../main-window'
import { partitionFor, serverOrigin } from '../server'
import { prepareSession } from '../session'
import { LOCAL_ORIGIN } from '../url-policy'
import { readCustomCubeCode, rememberCustomCube } from './custom-cubes'
import { isMainPage } from './recent-order-model'
import { callCrewService } from './service-call'
import { centredOver, serviceRequest } from './upgrades-model'

const PRELOAD = join(import.meta.dirname, '../preload/crew-cube-maker.cjs')
const SAVE_TIMEOUT_MS = 45_000
const AGENT_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

let window: BrowserWindow | null = null
let wearerId: string | null = null

function fromPage(event: IpcMainInvokeEvent): boolean {
    const frame = event.senderFrame
    if (!frame || frame.isDestroyed() || frame !== event.sender.mainFrame) return false
    const url = new URL(frame.url)
    return `${url.protocol}//${url.host}` === LOCAL_ORIGIN && url.pathname === CREW_CUBE_MAKER_PAGE
}

function on<Args extends unknown[], Result>(channel: string, fallback: Result, handler: (...args: Args) => Result | Promise<Result>): void {
    handle<Args, Result>(channel, ['local'], (event, ...args) => (fromPage(event) ? handler(...args) : fallback))
}

function openCubeMaker(agentId: unknown): void {
    const hub = serverOrigin()
    if (typeof agentId !== 'string' || !AGENT_ID.test(agentId) || !hub) return
    wearerId = agentId
    if (window && !window.isDestroyed()) {
        window.webContents.send(CREW_CUBE_MAKER_EVENTS.refresh)
        window.show()
        window.focus()
        return
    }
    const partition = partitionFor(hub)
    prepareSession(partition, hub)
    const main = getMainWindow()
    const created = new BrowserWindow({
        ...centredOver(main && !main.isDestroyed() ? main.getBounds() : null, 760, 640),
        minWidth: 360,
        minHeight: 480,
        title: CUBE_MAKER_STRINGS.title,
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
    void contents.loadURL(`${LOCAL_ORIGIN}${CREW_CUBE_MAKER_PAGE}`)
}

async function wearer(): Promise<CubeWearer | null> {
    const coworker = coworkerDockState()?.coworkers.find(({ id }) => id === wearerId)
    return coworker ? { name: coworker.name, code: await readCustomCubeCode(coworker.look ?? {}) } : null
}

async function save(code: unknown): Promise<UpgradesResult<null>> {
    const crewMemberId = wearerId
    if (!crewMemberId || typeof code !== 'string' || !customCubeOf(code)) return { ok: false, message: null }
    const path = `/v1/crew-members/${crewMemberId}/custom-cube`
    const answer = await callCrewService((service, token, workspace) => serviceRequest(service, token, workspace, path, 'PUT', { code }), savedCustomCubeSchema, { signedOut: CUBE_MAKER_STRINGS.signedOut, timeoutMs: SAVE_TIMEOUT_MS })
    if (!answer.ok) return answer
    rememberCustomCube(answer.value.image.id, answer.value.code)
    readCrewAgain()
    return { ok: true, value: null }
}

let registered = false

// Called from Rerun's start(): a failure here must never stop the main window from opening.
export function registerCubeMaker(): void {
    if (registered) return
    registered = true
    try {
        on(CREW_CUBE_MAKER_IPC.wearer, null, () => wearer())
        on(CREW_CUBE_MAKER_IPC.save, { ok: false, message: null }, (code: unknown) => save(code))
        on(CREW_CUBE_MAKER_IPC.close, undefined, () => {
            if (window && !window.isDestroyed()) window.close()
        })
        ipcMain.handle(CREW_CUBED_PAGE_IPC.makeCube, (event, agentId: unknown) => {
            if (isMainPage(event.sender, getMainWindow()?.webContents, serverOrigin())) openCubeMaker(agentId)
        })
    } catch (error) {
        console.error('[crew-cube-maker] not available:', error)
    }
}

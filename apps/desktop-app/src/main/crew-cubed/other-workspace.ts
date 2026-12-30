// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The plan's other workspace (docs/crew-cubed/crew-home-plan.md): the File menu's line, and the row under the list of
// workspaces (other-workspace-row-script.ts). Neither shows while the switch is off. Asked again when the open workspace changes, and
// every few seconds while one is being made.
import { bestEffort, crewCubedOtherWorkspaceSchema, type CrewCubedOtherWorkspace } from '@rerun/contracts'
import { dialog, ipcMain, Menu, type IpcMainInvokeEvent, type MenuItemConstructorOptions } from 'electron'
import { CREW_CUBED_PAGE_IPC } from '../../shared/crew-shell/channels'
import { onDockState } from '../crew-blocks/data'
import { askName } from './name-window'
import { isMainPage } from './recent-order-model'
import {
    OTHER_WORKSPACE_FAILED,
    OTHER_WORKSPACE_MENU_ID,
    OTHER_WORKSPACE_POLL_MS,
    OTHER_WORKSPACE_SIGNED_OUT,
    otherWorkspaceAsk,
    otherWorkspaceLine,
    otherWorkspaceReady,
    otherWorkspaceRow,
    readOtherCall,
    startOtherCall,
    openWorkspacePath,
} from './other-workspace-model'

// Loaded when first needed: the menu is built before the windows are, and in tests without them.
const mainWindow = async () => (await import('../main-window')).getMainWindow()
const callCrewService: typeof import('./service-call').callCrewService = async (...args) => (await import('./service-call')).callCrewService(...args)

let answer: CrewCubedOtherWorkspace | null = null
let workspace: string | null = null
// Turned on from this app, in this run: only then is the person told when it is ready.
let startedHere = false
let madeHere = false
let timer: ReturnType<typeof setTimeout> | null = null
let reading = false
let asking = false

function show(next: CrewCubedOtherWorkspace | null): void {
    answer = next
    const item = Menu.getApplicationMenu()?.getMenuItemById(OTHER_WORKSPACE_MENU_ID)
    const line = otherWorkspaceLine(next)
    if (item) {
        item.visible = line !== null
        item.enabled = line?.enabled ?? false
        if (line) item.label = line.label
    }
    if (timer) clearTimeout(timer)
    timer = next?.state === 'making' ? setTimeout(() => bestEffort(read(), 'crew-cubed other workspace: read'), OTHER_WORKSPACE_POLL_MS) : null
}

async function tellReady(made: CrewCubedOtherWorkspace): Promise<void> {
    const main = await mainWindow()
    const { message, detail, buttons } = otherWorkspaceReady(made)
    const options = { type: 'info' as const, message, detail, buttons }
    // Never opened on its own: the person may be in the middle of writing.
    const { response } = await (main && !main.isDestroyed() ? dialog.showMessageBox(main, { ...options, defaultId: 0, cancelId: 1 }) : dialog.showMessageBox(options))
    if (buttons.length > 1 && response === 0) await openMade(made)
}

async function openMade({ workspaceId }: CrewCubedOtherWorkspace): Promise<void> {
    if (workspaceId !== undefined) (await import('../main-window')).loadAppPath(openWorkspacePath(workspaceId))
}

async function read(): Promise<void> {
    if (reading) return
    reading = true
    const asked = workspace
    try {
        const result = await callCrewService(readOtherCall, crewCubedOtherWorkspaceSchema, { signedOut: OTHER_WORKSPACE_SIGNED_OUT })
        // Another workspace was opened meanwhile: its own answer is on the way.
        if (asked !== workspace) return
        // No answer keeps what is shown, and keeps asking while one is being made.
        if (!result.ok) return show(answer)
        const ready = startedHere && result.value.state === 'ready'
        show(result.value)
        if (ready) {
            startedHere = false
            madeHere = true
            await tellReady(result.value)
        }
    } finally {
        reading = false
    }
}

async function turnOn(): Promise<void> {
    const offered = answer
    if (asking || !offered || offered.state !== 'none') return
    const askedIn = workspace
    const main = await mainWindow()
    const over = main && !main.isDestroyed() ? main : null
    asking = true
    const name = await askName(over, otherWorkspaceAsk(offered)).finally(() => (asking = false))
    // Another workspace was opened behind the question: it was asked of the one before.
    if (name === null || askedIn !== workspace) return
    const result = await callCrewService(startOtherCall(name), crewCubedOtherWorkspaceSchema, { signedOut: OTHER_WORKSPACE_SIGNED_OUT, timeoutMs: 30_000 })
    if (!result.ok) {
        const failed = { type: 'warning' as const, message: OTHER_WORKSPACE_FAILED, detail: result.message ?? '', buttons: ['OK'] }
        return void (await (over ? dialog.showMessageBox(over, failed) : dialog.showMessageBox(failed)))
    }
    startedHere = true
    show(result.value)
}

// Called while Rerun builds its menu, which it may do again: the line comes back as it last stood.
export function otherWorkspaceMenuItems(): MenuItemConstructorOptions[] {
    try {
        const line = otherWorkspaceLine(answer)
        return [{ id: OTHER_WORKSPACE_MENU_ID, label: line?.label ?? 'Turn On Workspace…', visible: line !== null, enabled: line?.enabled ?? false, click: () => bestEffort(turnOn(), 'crew-cubed other workspace: turn on') }]
    } catch {
        return []
    }
}

// Main window only, as every call of the hosted page.
async function fromMainPage(event: IpcMainInvokeEvent): Promise<boolean> {
    const [main, { serverOrigin }] = await Promise.all([mainWindow(), import('../server')])
    return isMainPage(event.sender, main?.webContents, serverOrigin())
}

export function registerOtherWorkspace(): void {
    ipcMain.handle(CREW_CUBED_PAGE_IPC.otherWorkspace, async event => ((await fromMainPage(event)) ? otherWorkspaceRow(answer, madeHere) : null))
    ipcMain.handle(CREW_CUBED_PAGE_IPC.useOtherWorkspace, async event => {
        if (!(await fromMainPage(event))) return
        bestEffort(answer?.state === 'ready' ? openMade(answer) : turnOn(), 'crew-cubed other workspace: from the list')
    })
}

onDockState(state => {
    const next = state?.workspaceKey ?? null
    if (next === workspace) return
    workspace = next
    startedHere = false
    madeHere = false
    show(null)
    if (next) bestEffort(read(), 'crew-cubed other workspace: read')
})

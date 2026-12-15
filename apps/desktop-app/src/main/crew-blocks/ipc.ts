// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Blocks window's channels. Every handler answers the Blocks window only: any other sender,
// the main window included, gets nothing.

import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { CREW_BLOCKS_IPC } from '../../shared/crew-blocks/channels'
import type { TakeMeThere } from '../../shared/crew-blocks/actions'
import type { Snapshot, WindowStatus } from '../../shared/crew-blocks/types'
import { cleanView, type CrewView, type ViewStatus } from '../../shared/crew-blocks/views'

export { CREW_BLOCKS_EVENTS } from '../../shared/crew-blocks/channels'

export type BlocksIpcHandlers = {
    snapshot: () => Snapshot | null
    openAgent: (agentId: string) => void
    showMain: () => void
    locale: () => string
    view: () => ViewStatus
    windowStatus: () => WindowStatus
    setView: (view: CrewView) => void
    dragDivider: (screenX: number, done: boolean) => void
}

export function fromBlocks(sender: WebContents | null | undefined, blocks: WebContents | null): boolean {
    return !!sender && !!blocks && sender === blocks
}

const MAX_ID = 100

export function cleanAgentId(raw: unknown): string | null {
    return typeof raw === 'string' && raw.length > 0 && raw.length <= MAX_ID ? raw : null
}

export function cleanDestination(raw: unknown): TakeMeThere | null {
    if (!raw || typeof raw !== 'object') return null
    const { kind, agentId } = raw as { kind?: unknown; agentId?: unknown }
    if (kind === 'box') return { kind: 'box' }
    const id = cleanAgentId(agentId)
    return kind === 'agent' && id ? { kind: 'agent', agentId: id } : null
}

export function registerBlocksIpc(blocksContents: () => WebContents | null, barContents: () => WebContents | null, handlers: BlocksIpcHandlers): void {
    const guard = (event: IpcMainInvokeEvent) => fromBlocks(event.sender, blocksContents())
    ipcMain.handle(CREW_BLOCKS_IPC.snapshot, (event) => (guard(event) ? handlers.snapshot() : null))
    ipcMain.handle(CREW_BLOCKS_IPC.locale, (event) => (guard(event) ? handlers.locale() : 'en'))
    ipcMain.handle(CREW_BLOCKS_IPC.windowStatus, (event) => (guard(event) ? handlers.windowStatus() : null))
    ipcMain.handle(CREW_BLOCKS_IPC.openAgent, (event, raw: unknown) => {
        const agentId = cleanAgentId(raw)
        if (guard(event) && agentId) handlers.openAgent(agentId)
    })
    ipcMain.handle(CREW_BLOCKS_IPC.takeMeThere, (event, raw: unknown) => {
        const destination = cleanDestination(raw)
        if (!guard(event) || !destination) return
        // The rest is done in the main app, which gets its whole window for it.
        handlers.showMain()
        if (destination.kind === 'agent') handlers.openAgent(destination.agentId)
    })
    // The view is also the bar's: it holds the switch.
    const ours = (event: IpcMainInvokeEvent) => guard(event) || fromBlocks(event.sender, barContents())
    ipcMain.handle(CREW_BLOCKS_IPC.view, (event) => (ours(event) ? handlers.view() : { view: 'conversation', split: false }))
    ipcMain.handle(CREW_BLOCKS_IPC.setView, (event, raw: unknown) => {
        const view = cleanView(raw)
        if (ours(event) && view) handlers.setView(view)
    })
    ipcMain.handle(CREW_BLOCKS_IPC.dragDivider, (event, screenX: unknown, done: unknown) => {
        if (guard(event) && typeof screenX === 'number' && Number.isFinite(screenX)) handlers.dragDivider(screenX, done === true)
    })
}

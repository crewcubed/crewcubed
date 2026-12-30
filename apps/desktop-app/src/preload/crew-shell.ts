// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// `window.crewShell`, for the shell's own Quick Ask, notch island and coworker dock pages only, and
// `window.crewCubedPage`, for the hosted app's pages (only the main window's is answered).
// Imported by one marked line of Rerun's preload; the main process checks the sender's page again
// on every call.

import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { NotchIslandView, QuickAskShortcutKind } from '@rerun/contracts'
import { CREW_CUBED_PAGE_IPC, CREW_SHELL_IPC, crewShellPageOf, type CrewCubedPageApi, type CrewDockView, type CrewShellApi, type CrewPictures, type IslandAnswerResult, type IslandAsk, type QuickAskChief, type QuickAskSendResult } from '../shared/crew-shell/channels'
import { IPC_EVENTS } from '../shared/ipc-channels'
import { LOCAL_ORIGIN } from '../main/url-policy'

// [CREW-CUBED] `window.crewLead`: who leads the open workspace, for this window's texts (shared/crew-words.ts): Butler in a
// Personal workspace. Asked of the main process and kept for a moment, so a screen that reads many texts asks once.
// Written out here, not imported: a sandboxed preload cannot load a chunk shared with another preload.
let crewLeadKept: { kind: string; at: number } | null = null
function exposeCrewLead(): void {
    contextBridge.exposeInMainWorld('crewLead', {
        kind: (): string => {
            const now = Date.now()
            if (!crewLeadKept || now - crewLeadKept.at > 400) crewLeadKept = { kind: ipcRenderer.sendSync('crew-cubed:lead-kind') === 'butler' ? 'butler' : 'chief', at: now }
            return crewLeadKept.kind
        },
    })
}

function listen<T>(channel: string, callback: (value: T) => void): () => void {
    const listener = (_event: IpcRendererEvent, value: T) => callback(value)
    ipcRenderer.on(channel, listener)
    return () => ipcRenderer.removeListener(channel, listener)
}

const api: CrewShellApi = {
    quickAsk: {
        chief: () => ipcRenderer.invoke(CREW_SHELL_IPC.quickAskChief) as Promise<QuickAskChief>,
        send: (text) => ipcRenderer.invoke(CREW_SHELL_IPC.quickAskSend, String(text)) as Promise<QuickAskSendResult>,
        close: () => void ipcRenderer.invoke(CREW_SHELL_IPC.quickAskClose),
        hold: (busy) => void ipcRenderer.invoke(CREW_SHELL_IPC.quickAskHold, busy === true),
        openApp: () => void ipcRenderer.invoke(CREW_SHELL_IPC.quickAskOpenApp),
        onShortcut: (callback) => {
            const stop = listen<QuickAskShortcutKind>(IPC_EVENTS.quickAskShortcut, callback)
            void (ipcRenderer.invoke(CREW_SHELL_IPC.quickAskTakePending) as Promise<QuickAskShortcutKind | null>).then((kind) => {
                if (kind) callback(kind)
            })
            return stop
        },
        onHidden: (callback) => listen<void>(IPC_EVENTS.quickAskHidden, () => callback()),
    },
    dock: {
        get: () => ipcRenderer.invoke(CREW_SHELL_IPC.dockGet) as Promise<CrewDockView | null>,
        onChange: (callback) => listen<CrewDockView>(IPC_EVENTS.coworkerDockView, callback),
        open: (agentId) => void ipcRenderer.invoke(CREW_SHELL_IPC.dockOpen, String(agentId)),
        openNote: (noteId) => void ipcRenderer.invoke(CREW_SHELL_IPC.dockOpenNote, String(noteId)),
        markRead: (noteId) => void ipcRenderer.invoke(CREW_SHELL_IPC.dockMarkRead, String(noteId)),
        showMenu: (agentId) => void ipcRenderer.invoke(CREW_SHELL_IPC.dockShowMenu, typeof agentId === 'string' ? agentId : undefined),
        setCollapsed: (collapsed) => void ipcRenderer.invoke(CREW_SHELL_IPC.dockSetCollapsed, collapsed === true),
        setRegions: (interactive, rects) =>
            void ipcRenderer.invoke(
                CREW_SHELL_IPC.dockSetRegions,
                interactive === true,
                Array.isArray(rects) ? rects.map((rect) => ({ x: Number(rect.x), y: Number(rect.y), width: Number(rect.width), height: Number(rect.height) })) : [],
            ),
        create: () => void ipcRenderer.invoke(CREW_SHELL_IPC.dockCreate),
        move: (y) => void ipcRenderer.invoke(CREW_SHELL_IPC.dockMove, Number(y)),
        pictures: () => ipcRenderer.invoke(CREW_SHELL_IPC.dockPictures) as Promise<CrewPictures>,
    },
    island: {
        get: () => ipcRenderer.invoke(CREW_SHELL_IPC.islandGet) as Promise<NotchIslandView | null>,
        onChange: (callback) => listen<NotchIslandView>(IPC_EVENTS.notchIslandView, callback),
        setInteractive: (interactive) => void ipcRenderer.invoke(CREW_SHELL_IPC.islandSetInteractive, interactive === true),
        open: (agentId) => void ipcRenderer.invoke(CREW_SHELL_IPC.islandOpen, String(agentId)),
        openNote: (noteId) => void ipcRenderer.invoke(CREW_SHELL_IPC.islandOpenNote, String(noteId)),
        markRead: (noteId) => void ipcRenderer.invoke(CREW_SHELL_IPC.islandMarkRead, String(noteId)),
        ask: () => void ipcRenderer.invoke(CREW_SHELL_IPC.islandAsk),
        peek: (noteId) => ipcRenderer.invoke(CREW_SHELL_IPC.islandPeek, String(noteId)) as Promise<IslandAsk>,
        answer: (noteId, answer) => ipcRenderer.invoke(CREW_SHELL_IPC.islandAnswer, String(noteId), String(answer)) as Promise<IslandAnswerResult>,
        pictures: () => ipcRenderer.invoke(CREW_SHELL_IPC.islandPictures) as Promise<CrewPictures>,
    },
}

if (location.origin === LOCAL_ORIGIN && crewShellPageOf(location.pathname)) exposeCrewLead() // [CREW-CUBED] Butler's workspace
if (location.origin === LOCAL_ORIGIN && crewShellPageOf(location.pathname)) contextBridge.exposeInMainWorld('crewShell', api)

const page: CrewCubedPageApi = {
    open: (agentId) => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.open, String(agentId)),
    listOrder: (order) => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.listOrder, order === 'recent' ? 'recent' : 'dept'),
    pin: (agentId) => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.pin, String(agentId)),
    unpin: (agentId) => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.unpin, String(agentId)),
    orderPins: (agentIds) => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.orderPins, Array.isArray(agentIds) ? agentIds.map(String) : []),
    openUpgrades: () => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.openUpgrades),
    creditsLeft: () => ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.creditsLeft) as Promise<number | null>,
    forgetCubePick: (agentId) => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.forgetCubePick, String(agentId)),
    ourShareLink: (rerunToken) => ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.ourShareLink, String(rerunToken)) as Promise<string | null>,
    inviteDepts: () => ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.inviteDepts) as ReturnType<CrewCubedPageApi['inviteDepts']>,
    saveInviteDepts: (email, deptIds) => ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.saveInviteDepts, String(email), Array.isArray(deptIds) ? deptIds.map(String) : []) as ReturnType<CrewCubedPageApi['saveInviteDepts']>,
    makeCube: (agentId) => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.makeCube, String(agentId)),
    otherWorkspace: () => ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.otherWorkspace) as ReturnType<CrewCubedPageApi['otherWorkspace']>,
    useOtherWorkspace: () => void ipcRenderer.invoke(CREW_CUBED_PAGE_IPC.useOtherWorkspace),
}

if (location.protocol === 'https:' || location.protocol === 'http:') contextBridge.exposeInMainWorld('crewCubedPage', page)

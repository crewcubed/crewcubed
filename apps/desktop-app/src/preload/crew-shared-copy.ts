// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The shared Crew Member window's preload: `window.crewSharedCopy` and nothing else. It imports only
// `electron` and the channel names, so the bundler never shares a chunk with the app's own preload.
import { contextBridge, ipcRenderer } from 'electron'
import { CREW_SHARED_COPY_EVENTS, CREW_SHARED_COPY_IPC, type CrewSharedCopyApi } from '../shared/crew-shared-copy/channels'

const api: CrewSharedCopyApi = {
    card: () => ipcRenderer.invoke(CREW_SHARED_COPY_IPC.card),
    depts: () => ipcRenderer.invoke(CREW_SHARED_COPY_IPC.depts),
    add: deptId => ipcRenderer.invoke(CREW_SHARED_COPY_IPC.add, String(deptId)),
    close: () => void ipcRenderer.invoke(CREW_SHARED_COPY_IPC.close),
    onRefresh: callback => {
        const listener = () => callback()
        ipcRenderer.on(CREW_SHARED_COPY_EVENTS.refresh, listener)
        return () => ipcRenderer.removeListener(CREW_SHARED_COPY_EVENTS.refresh, listener)
    },
}

contextBridge.exposeInMainWorld('crewSharedCopy', api)

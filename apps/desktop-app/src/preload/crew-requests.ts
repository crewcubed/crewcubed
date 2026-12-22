// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The preload of the window where an admin answers Chief: `window.crewRequests` and nothing else. It imports only
// `electron` and the channel names, so the bundler never shares a chunk with the app's own preload.
import { contextBridge, ipcRenderer } from 'electron'
import { CREW_REQUESTS_EVENTS, CREW_REQUESTS_IPC, type CrewRequestsApi } from '../shared/crew-requests/channels'

const api: CrewRequestsApi = {
    list: () => ipcRenderer.invoke(CREW_REQUESTS_IPC.list),
    approve: id => ipcRenderer.invoke(CREW_REQUESTS_IPC.approve, String(id)),
    decline: id => ipcRenderer.invoke(CREW_REQUESTS_IPC.decline, String(id)),
    later: () => void ipcRenderer.invoke(CREW_REQUESTS_IPC.later),
    close: () => void ipcRenderer.invoke(CREW_REQUESTS_IPC.close),
    onRefresh: callback => {
        const listener = () => callback()
        ipcRenderer.on(CREW_REQUESTS_EVENTS.refresh, listener)
        return () => ipcRenderer.removeListener(CREW_REQUESTS_EVENTS.refresh, listener)
    },
}

contextBridge.exposeInMainWorld('crewRequests', api)

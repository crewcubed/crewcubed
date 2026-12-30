// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The cube maker window's preload: `window.crewCubeMaker` and nothing else. It imports only `electron` and the channel
// names, so the bundler never shares a chunk with the app's own preload.
import { contextBridge, ipcRenderer } from 'electron'
import { CREW_CUBE_MAKER_EVENTS, CREW_CUBE_MAKER_IPC, type CrewCubeMakerApi } from '../shared/crew-cube-maker/channels'

const api: CrewCubeMakerApi = {
    wearer: () => ipcRenderer.invoke(CREW_CUBE_MAKER_IPC.wearer),
    save: code => ipcRenderer.invoke(CREW_CUBE_MAKER_IPC.save, String(code)),
    close: () => void ipcRenderer.invoke(CREW_CUBE_MAKER_IPC.close),
    onRefresh: callback => {
        const listener = () => callback()
        ipcRenderer.on(CREW_CUBE_MAKER_EVENTS.refresh, listener)
        return () => ipcRenderer.removeListener(CREW_CUBE_MAKER_EVENTS.refresh, listener)
    },
}

contextBridge.exposeInMainWorld('crewCubeMaker', api)

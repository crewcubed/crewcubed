// [CREW-CUBED] Upgrades. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Upgrades window's preload: `window.crewUpgrades` and nothing else. It imports only `electron`
// and the channel names, so the bundler never shares a chunk with the app's own preload.

import { contextBridge, ipcRenderer } from 'electron'
import { CREW_UPGRADES_EVENTS, CREW_UPGRADES_IPC, type CrewUpgradesApi } from '../shared/crew-upgrades/channels'

const api: CrewUpgradesApi = {
    view: () => ipcRenderer.invoke(CREW_UPGRADES_IPC.view),
    change: choice => ipcRenderer.invoke(CREW_UPGRADES_IPC.change, choice),
    billing: () => ipcRenderer.invoke(CREW_UPGRADES_IPC.billing),
    buyCredits: priceId => ipcRenderer.invoke(CREW_UPGRADES_IPC.buyCredits, String(priceId)),
    locale: () => ipcRenderer.invoke(CREW_UPGRADES_IPC.locale),
    onRefresh: callback => {
        const listener = () => callback()
        ipcRenderer.on(CREW_UPGRADES_EVENTS.refresh, listener)
        return () => ipcRenderer.removeListener(CREW_UPGRADES_EVENTS.refresh, listener)
    },
}

contextBridge.exposeInMainWorld('crewUpgrades', api)

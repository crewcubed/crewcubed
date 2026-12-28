// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Who leads the open workspace, for the texts of every window (shared/crew-words.ts): Butler in a Personal workspace.
import { leadOf, type LeadKind } from '@rerun/contracts'
import { ipcMain } from 'electron'
import { LEAD_KIND_CHANNEL, setLeadSource } from '../../shared/crew-words'
import { latestDockState } from '../crew-blocks/data'
import { knownLeadKind, lastReadLeadKind } from './chief-identity'

// The hub's own list says it for a renamed lead; until it is read, the dock's names do.
export function openLeadKind(): LeadKind {
    const state = latestDockState()
    if (!state?.workspaceKey) return lastReadLeadKind() ?? 'chief'
    return knownLeadKind(state.workspaceKey) ?? leadOf(state.coworkers)?.kind ?? 'chief'
}

setLeadSource(openLeadKind)
ipcMain.on(LEAD_KIND_CHANNEL, (event) => {
    event.returnValue = openLeadKind()
})

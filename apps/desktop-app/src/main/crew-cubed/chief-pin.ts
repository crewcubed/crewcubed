import { bestEffort, chiefIdOf } from '@rerun/contracts'
import type { WebContents } from 'electron'
import { latestDockState, onDockState } from '../crew-blocks/data'
import { getMainWindow } from '../main-window'
import { knownChiefId, onChiefLearnt } from './chief-identity'
import { openLeadKind } from './lead-words'

// [CREW-CUBED] Chief pinned first on the hosted page's Home, as on the phone. The page keeps its pins
// itself; the script added to it (hosted-page-script.ts) keeps Chief first, once it is told who Chief is.
export function tellPageWhoIsChief(contents: WebContents | undefined = getMainWindow()?.webContents): void {
    const state = latestDockState()
    if (!contents || contents.isDestroyed() || !state?.workspaceKey) return
    const chiefId = chiefIdOf(state.coworkers, knownChiefId(state.workspaceKey))
    bestEffort(contents.executeJavaScript(`window.__crewCubedLeadKind = ${JSON.stringify(openLeadKind())}; window.__crewCubedPinChief?.(${JSON.stringify(state.workspaceKey)}, ${JSON.stringify(chiefId)})`, true), 'crew-cubed chief pin')
}

onDockState(() => tellPageWhoIsChief())
onChiefLearnt(() => tellPageWhoIsChief())

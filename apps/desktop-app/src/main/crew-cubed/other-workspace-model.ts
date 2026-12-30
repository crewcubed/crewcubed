// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The plan's other workspace (docs/crew-cubed/crew-home-plan.md), as the File menu and the list of workspaces show it:
// Personal beside Work, or Work beside Personal. The service decides; this turns its answer into words.
// The lead and his place come from the service, so the words read the same in a Work and in a Personal workspace.
import { OTHER_WORKSPACE_NAME_MAX, OTHER_WORKSPACE_NAMES, type CrewCubedOtherWorkspace } from '@rerun/contracts'
import type { OtherWorkspaceRow } from '../../shared/crew-shell/channels'
import type { NameQuestion } from './name-form'
import { serviceRequest, type ServiceCall } from './upgrades-model'

export const OTHER_WORKSPACE_PATH = '/v1/workspaces/other'
export const OTHER_WORKSPACE_MENU_ID = 'crew-other-workspace'
export const OTHER_WORKSPACE_POLL_MS = 8_000

export const readOtherCall = (service: string, token: string, workspace: string): ServiceCall => serviceRequest(service, token, workspace, OTHER_WORKSPACE_PATH, 'GET')
// Without a name the service gives it its usual one.
export const startOtherCall =
    (name: string) =>
    (service: string, token: string, workspace: string): ServiceCall =>
        serviceRequest(service, token, workspace, OTHER_WORKSPACE_PATH, 'POST', name ? { name } : {})

const KINDS = { personal: 'Personal', work: 'Work' } as const

export type OtherWorkspaceLine = { label: string; enabled: boolean }

// Null: the menu shows nothing. The switch is off, or the person does not pay for the plan. Gray once it is there.
export function otherWorkspaceLine(other: CrewCubedOtherWorkspace | null): OtherWorkspaceLine | null {
    if (!other?.other) return null
    if (other.state === 'none') return { label: `Turn On ${KINDS[other.other]} Workspace…`, enabled: true }
    if (other.state === 'making') return { label: `Setting Up ${KINDS[other.other]} Workspace…`, enabled: false }
    if (other.state === 'ready') return { label: `Turn On ${KINDS[other.other]} Workspace`, enabled: false }
    return null
}

// The same, under the list of workspaces. Made here, it opens there until the page's own list has it; made elsewhere, it
// says nothing, as another admin of this workspace may have no place in that one.
export function otherWorkspaceRow(other: CrewCubedOtherWorkspace | null, madeHere: boolean): OtherWorkspaceRow | null {
    if (!other?.other) return null
    const kind = KINDS[other.other]
    if (other.state === 'none') return { label: `Add ${kind}`, tag: 'Free Upgrade', enabled: true }
    if (other.state === 'making') return { label: `Setting Up ${kind}…`, tag: null, enabled: false }
    if (madeHere && other.state === 'ready' && other.workspaceId !== undefined) return { label: `Open ${kind}`, tag: 'New', enabled: true, opens: other.workspaceId }
    return null
}

// Rerun's own address for a page that names its workspace (apps/ui/lib/workspace/workspace-header.ts).
export const openWorkspacePath = (workspaceId: number): string => `/?workspace=${workspaceId}`

export type OtherWorkspaceDialog = { message: string; detail: string; buttons: string[] }

export function otherWorkspaceAsk(other: CrewCubedOtherWorkspace): NameQuestion {
    const personal = other.other === 'personal'
    const what = personal ? 'A second workspace for your home and personal life, kept apart from work.' : 'A second workspace for your work, kept apart from your personal life.'
    const lead = other.lead ? ` ${other.lead} leads your crew there.` : ''
    return { message: `Turn on your ${KINDS[other.other ?? 'personal']} workspace?`, detail: `${what} It is included in your plan and gets its own monthly credits.${lead}`, label: 'What should it be called?', placeholder: OTHER_WORKSPACE_NAMES[other.other ?? 'personal'], max: OTHER_WORKSPACE_NAME_MAX, submit: 'Turn On', cancel: 'Cancel' }
}

export function otherWorkspaceReady(other: CrewCubedOtherWorkspace): OtherWorkspaceDialog {
    const waiting = other.lead && other.dept ? `${other.lead} is waiting for you in ${other.dept}. ` : ''
    return { message: `Your ${KINDS[other.other ?? 'personal']} workspace is ready`, detail: `${waiting}You can also open it later from your list of workspaces.`, buttons: other.workspaceId === undefined ? ['OK'] : ['Open It', 'Later'] }
}

export const OTHER_WORKSPACE_FAILED = "Couldn't turn it on"
export const OTHER_WORKSPACE_SIGNED_OUT = 'Sign in to Crew Cubed again, then try once more.'

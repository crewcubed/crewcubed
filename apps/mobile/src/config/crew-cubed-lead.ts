// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Who leads the open workspace: Chief, or Butler in a Personal one (docs/crew-cubed/crew-home-plan.md). The Home learns it
// from its crew; the texts of the whole app follow it (i18n/messages.ts), and so does the name of the lead's star. Kept on
// the device per workspace, so a Personal workspace opens in the words of a home before its crew is read again.
import { leadOf, type LeadKind } from '@rerun/contracts'
import * as SecureStore from 'expo-secure-store'
import { useSyncExternalStore } from 'react'

const KEY = 'crewcubed.butler-workspaces'

// The workspaces Butler leads. `undefined` until the device's list is read.
let butlers: Set<string> | undefined
let open: string | null = null
const listeners = new Set<() => void>()

function known(): Set<string> {
    if (butlers) return butlers
    try {
        const stored: unknown = JSON.parse(SecureStore.getItem(KEY) ?? '[]')
        butlers = new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [])
    } catch {
        butlers = new Set()
    }
    return butlers
}

const kindOf = (workspaceId: string | number | null | undefined): LeadKind => (workspaceId != null && known().has(String(workspaceId)) ? 'butler' : 'chief')

// From a crew that was read in full: one without a lead yet is a Work workspace until Butler shows up in it.
export function noteLead(workspaceId: string | number | null | undefined, crew: readonly { id: string; name: string; description?: string | null }[]): void {
    if (workspaceId == null) return
    const id = String(workspaceId)
    const butler = leadOf(crew)?.kind === 'butler'
    if (known().has(id) === butler) return
    if (butler) known().add(id)
    else known().delete(id)
    try {
        SecureStore.setItem(KEY, JSON.stringify([...known()]))
    } catch {
        // Not kept: the next read of the crew says it again.
    }
    listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

function setOpenWorkspace(workspaceId: string | number | null): void {
    open = workspaceId == null ? null : String(workspaceId)
}

// `workspaceId`: the open workspace, from the caller's own useAuth(): this file is read by code that runs before sign-in.
export function useLeadKind(workspaceId: string | number | null | undefined): LeadKind {
    setOpenWorkspace(workspaceId ?? null)
    return useSyncExternalStore(subscribe, () => kindOf(workspaceId))
}

// For code outside the React tree: the lead of the workspace a screen last rendered in.
export function currentLeadKind(): LeadKind {
    return kindOf(open)
}

export function resetLeadsForTest(): void {
    butlers = new Set()
    open = null
}

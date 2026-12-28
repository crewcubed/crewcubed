// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The other workspace of the plan (docs/crew-cubed/crew-home-plan.md): Personal beside Work, or Work beside Personal, turned on
// once by the person who pays. The service decides everything; the phone asks, shows and waits.
import { crewCubedOtherWorkspaceSchema, OTHER_WORKSPACE_NAME_MAX, type CrewCubedOtherWorkspace } from '@rerun/contracts'
import { useCallback, useEffect, useSyncExternalStore } from 'react'

import { useAuth } from '@/auth/AuthProvider'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'
import { callService, type ServiceCaller } from '@/data/crew-cubed-service'

const PATH = '/v1/workspaces/other'
export const POLL_MS = 8_000

// One answer per workspace and app run, shared by every menu that shows it.
const answers = new Map<number, CrewCubedOtherWorkspace>()
const asking = new Set<number>()
// Turned on in this app run: only then is the person told when it is ready.
const startedHere = new Set<number>()
const listeners = new Set<() => void>()

function keep(workspaceId: number, answer: CrewCubedOtherWorkspace): void {
    answers.set(workspaceId, answer)
    for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
}

export async function readOtherWorkspace(origin: string, caller: ServiceCaller, send?: typeof fetch): Promise<void> {
    if (asking.has(caller.workspaceId)) return
    asking.add(caller.workspaceId)
    try {
        keep(caller.workspaceId, await callService(origin, caller, PATH, crewCubedOtherWorkspaceSchema, { timeoutMs: 15_000 }, send))
    } catch {
        // Nothing is shown; the next launch, or the next look while one is being made, asks again.
    } finally {
        asking.delete(caller.workspaceId)
    }
}

// Without a name the service gives it its usual one.
export async function turnOnOtherWorkspace(origin: string, caller: ServiceCaller, name: string, send?: typeof fetch): Promise<CrewCubedOtherWorkspace> {
    const called = name.trim().slice(0, OTHER_WORKSPACE_NAME_MAX)
    const answer = await callService(origin, caller, PATH, crewCubedOtherWorkspaceSchema, { method: 'POST', body: called ? { name: called } : {}, timeoutMs: 30_000 }, send)
    startedHere.add(caller.workspaceId)
    keep(caller.workspaceId, answer)
    return answer
}

// Once: the person is told a single time that the one they turned on is ready.
export function takeReadyNotice(workspaceId: number): boolean {
    return answers.get(workspaceId)?.state === 'ready' && startedHere.delete(workspaceId)
}

export function forgetOtherWorkspaces(): void {
    answers.clear()
    asking.clear()
    startedHere.clear()
}

export const otherWorkspaceOf = (workspaceId: number | undefined): CrewCubedOtherWorkspace | null => (workspaceId === undefined ? null : (answers.get(workspaceId) ?? null))

export function useOtherWorkspace(): { other: CrewCubedOtherWorkspace | null; turnOn: (name: string) => Promise<CrewCubedOtherWorkspace> } {
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const admin = me?.workspace.role === 'admin'
    const other = useSyncExternalStore(subscribe, () => otherWorkspaceOf(workspaceId))
    const state = other?.state

    useEffect(() => {
        if (!SERVICE_ORIGIN || !accessToken || workspaceId === undefined || !admin) return
        const origin = SERVICE_ORIGIN
        if (state === undefined) void readOtherWorkspace(origin, { accessToken, workspaceId })
        if (state !== 'making') return
        const timer = setInterval(() => void readOtherWorkspace(origin, { accessToken, workspaceId }), POLL_MS)
        return () => clearInterval(timer)
    }, [accessToken, workspaceId, admin, state])

    const turnOn = useCallback((name: string) => {
        if (!SERVICE_ORIGIN || !accessToken || workspaceId === undefined) return Promise.reject(new Error('Crew Cubed is not reachable from this app.'))
        return turnOnOtherWorkspace(SERVICE_ORIGIN, { accessToken, workspaceId }, name)
    }, [accessToken, workspaceId])

    return { other: admin ? other : null, turnOn }
}

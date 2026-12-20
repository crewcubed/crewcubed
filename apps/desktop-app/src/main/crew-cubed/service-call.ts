// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Crew Cubed service, called by the main process as the person: the hub's own session token, read from
// the main window's cookies, as the pins do, in the workspace the dock shows. Upgrades and shared Crew Members.
import { session as electronSession } from 'electron'
import type { UpgradesResult } from '../../shared/crew-upgrades/channels'
import { coworkerDockState } from '../coworker-dock'
import { partitionFor, serverOrigin } from '../server'
import { workspaceIdOf } from './local-shell/model'
import { accessTokenOf, pinsServiceFor } from './pins-model'
import { readAnswer, type ServiceCall } from './upgrades-model'

const SERVICE_TIMEOUT_MS = 20_000
const FAILED = { ok: false, message: null } as const

export function crewServiceOrigin(): string | null {
    const hub = serverOrigin()
    return hub ? pinsServiceFor(hub, process.env.CREW_CUBED_SERVICE_URL) : null
}

export async function callCrewService<T>(
    build: (service: string, token: string, workspace: string) => ServiceCall,
    schema: Parameters<typeof readAnswer<T>>[2],
    { signedOut, timeoutMs = SERVICE_TIMEOUT_MS }: { signedOut: string; timeoutMs?: number },
): Promise<UpgradesResult<T>> {
    const hub = serverOrigin()
    const service = crewServiceOrigin()
    const workspace = workspaceIdOf(coworkerDockState())
    if (!hub || !service || !workspace) return FAILED
    const token = accessTokenOf(await electronSession.fromPartition(partitionFor(hub)).cookies.get({ url: hub }))
    if (!token) return { ok: false, message: signedOut }
    const { url, init } = build(service, token, workspace)
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) }).catch(() => null)
    if (!res) return FAILED
    return readAnswer(res.status, await res.json().catch(() => null), schema)
}

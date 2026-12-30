// Who is calling: the hub's own session, checked with the hub on every call and never kept.
import { CREW_CUBED_SERVICE_HEADERS, meSchema } from '@rerun/contracts'
import { z } from 'zod'

import { ServiceError } from './errors.js'
import { HubNotFound, type CallInput, type OrgCall } from './hub.js'

export type Caller = { workspaceId: number; userId: string; admin: boolean }

export const bearerOf = (req: Request): string | undefined => req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]

// The person, from the hub alone. Enough to read what belongs to our own store; anything else goes through `callerOf`.
export async function sessionOf(req: Request, hubOrigin: string, send: typeof fetch = fetch): Promise<Caller & { workspace: string; email: string | null }> {
    const token = bearerOf(req)
    const workspaceHeader = req.headers.get(CREW_CUBED_SERVICE_HEADERS.workspace)
    const workspaceId = Number(workspaceHeader)
    if (!token || !workspaceHeader || !Number.isInteger(workspaceId)) throw new ServiceError('unauthenticated', 'Sign in again to continue.')

    const res = await send(new URL('/api/v1/me', hubOrigin), { headers: { authorization: `Bearer ${token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(workspaceId) }, signal: AbortSignal.timeout(10_000) })
    if (res.status === 401 || res.status === 403) throw new ServiceError('unauthenticated', 'Sign in again to continue.')
    if (!res.ok) throw new ServiceError('hubUnavailable', 'Crew Cubed could not reach your workspace. Try again in a moment.')
    const me = meSchema.safeParse(await res.json().catch(() => null))
    if (!me.success) throw new ServiceError('hubUnavailable', 'Crew Cubed could not read your account. Try again in a moment.')
    if (me.data.workspace.id !== workspaceId) throw new ServiceError('wrongWorkspace', 'This workspace is not the one you are signed in to.')
    return { workspaceId, userId: me.data.user.id, admin: me.data.workspace.role === 'admin', workspace: me.data.workspace.name ?? '', email: me.data.user.email }
}

// Whatever the person was invited to at our address becomes theirs, as when they sign in. Safe to repeat.
export async function joinInvited(req: Request, hubOrigin: string, workspaceId: number, send: typeof fetch = fetch): Promise<boolean> {
    const res = await send(new URL('/api/v1/bootstrap', hubOrigin), { method: 'POST', headers: { authorization: `Bearer ${bearerOf(req)}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(workspaceId) }, signal: AbortSignal.timeout(10_000) })
    return res.ok
}

export async function callerOf(req: Request, hubOrigin: string, org: OrgCall, send: typeof fetch = fetch): Promise<Caller> {
    const { workspaceId, userId, admin } = await sessionOf(req, hubOrigin, send)
    await activeWorkspace(org, workspaceId)
    return { workspaceId, userId, admin }
}

// Read leniently: the workspace is ours and active, or refused. A missing status counts as not active.
const workspaceAnswer = z.object({ status: z.string().optional(), credit: z.object({ usedMicros: z.number(), leftMicros: z.number(), given: z.boolean() }).optional() })
export type ActiveWorkspace = z.infer<typeof workspaceAnswer>

// Both doors call it: the phone on every request, Chief's tools on every tool call. An archived or
// suspended workspace keeps its records, but nothing may change it through the service.
export async function activeWorkspace(org: (operation: 'getWorkspace', input?: CallInput) => Promise<unknown>, workspaceId: number): Promise<ActiveWorkspace> {
    let answer: unknown
    try {
        answer = await org('getWorkspace', { params: { workspaceId } })
    } catch (err) {
        if (err instanceof HubNotFound) throw new ServiceError('notOurWorkspace', 'This workspace is not a Crew Cubed workspace.')
        throw err
    }
    const workspace = workspaceAnswer.safeParse(answer)
    if (!workspace.success || workspace.data.status !== 'active') throw new ServiceError('notOurWorkspace', 'This workspace is not active.')
    return workspace.data
}

export function requireAdmin(caller: Caller): void {
    if (!caller.admin) throw new ServiceError('notAdmin', 'Only an admin of your workspace can do this.')
}

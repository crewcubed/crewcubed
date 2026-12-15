// Who is calling: the hub's own session, checked with the hub on every call and never kept.
import { CREW_CUBED_SERVICE_HEADERS, meSchema } from '@rerun/contracts'

import { ServiceError } from './errors.js'
import { HubNotFound, type OrgCall } from './hub.js'

export type Caller = { workspaceId: number; userId: string; admin: boolean }

export async function callerOf(req: Request, hubOrigin: string, org: OrgCall, send: typeof fetch = fetch): Promise<Caller> {
    const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const workspaceHeader = req.headers.get(CREW_CUBED_SERVICE_HEADERS.workspace)
    const workspaceId = Number(workspaceHeader)
    if (!token || !workspaceHeader || !Number.isInteger(workspaceId)) throw new ServiceError('unauthenticated', 'Sign in again to continue.')

    const res = await send(new URL('/api/v1/me', hubOrigin), { headers: { authorization: `Bearer ${token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(workspaceId) }, signal: AbortSignal.timeout(10_000) })
    if (res.status === 401 || res.status === 403) throw new ServiceError('unauthenticated', 'Sign in again to continue.')
    if (!res.ok) throw new ServiceError('hubUnavailable', 'Crew Cubed could not reach your workspace. Try again in a moment.')
    const me = meSchema.safeParse(await res.json().catch(() => null))
    if (!me.success) throw new ServiceError('hubUnavailable', 'Crew Cubed could not read your account. Try again in a moment.')
    if (me.data.workspace.id !== workspaceId) throw new ServiceError('wrongWorkspace', 'This workspace is not the one you are signed in to.')

    try {
        await org('getWorkspace', { params: { workspaceId } })
    } catch (err) {
        if (err instanceof HubNotFound) throw new ServiceError('notOurWorkspace', 'This workspace is not a Crew Cubed workspace.')
        throw err
    }
    return { workspaceId, userId: me.data.user.id, admin: me.data.workspace.role === 'admin' }
}

export function requireAdmin(caller: Caller): void {
    if (!caller.admin) throw new ServiceError('notAdmin', 'Only an admin of your workspace can do this.')
}

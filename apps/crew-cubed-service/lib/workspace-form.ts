// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Settings, General of a workspace, saved with the person's own session as that form does: it always carries the name.
import { CREW_CUBED_SERVICE_HEADERS, mobileApi } from '@rerun/contracts'
import { z } from 'zod'

import { ServiceError } from './errors.js'
import { callHubAction, hubChanged } from './hub-actions.js'
import type { HubSession } from './sign-in.js'

const workspaceView = z.object({ workspace: z.object({ name: z.string().trim().min(1) }) })
const answerSchema = z.discriminatedUnion('ok', [z.object({ ok: z.literal(true) }), z.object({ ok: z.literal(false), code: z.string().optional() })])

export async function readHub(hub: HubSession, workspaceId: number, path: string): Promise<unknown> {
    const res = await hub.send(new URL(path, hub.origin), {
        headers: { authorization: `Bearer ${hub.token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(workspaceId) },
        signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`the hub answered ${res.status} for ${path}`)
    return res.json()
}

export async function saveWorkspaceForm(hub: HubSession, workspaceId: number, change: (form: FormData) => void): Promise<void> {
    const { workspace } = workspaceView.parse(await readHub(hub, workspaceId, mobileApi.getMe.path))
    const form = new FormData()
    form.append('name', workspace.name)
    change(form)
    const answer = answerSchema.safeParse(await callHubAction({ ...hub, workspaceId }, 'updateWorkspace', [form], { timeoutMs: 30_000 }))
    if (!answer.success) throw hubChanged('updateWorkspaceAction answered in a shape the service does not read')
    if (answer.data.ok) return
    console.error('[crew-cubed-service] workspace settings were refused', answer.data.code ?? 'no code')
    throw new ServiceError('hubUnavailable', 'Crew Cubed could not save this. Try again in a moment.')
}

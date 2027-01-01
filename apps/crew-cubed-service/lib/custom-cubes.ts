// [CREW-CUBED] The cubes customers make (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork of
// Rerun (AGPL-3.0-only); not part of Rerun.
//
// The hub keeps the picture as the Crew Member's own, and we keep the code it was drawn from under that picture's id, for
// good. So the picture worn always decides, and nothing here can say otherwise.
import { customCubeCode, customCubeOf, readCustomCubesSchema, saveCustomCubeSchema, type CustomCube, type CustomCubeCodes, type SavedCustomCube } from '@rerun/contracts'
import { z } from 'zod'

import { cubePicture } from './cube-picture.js'
import { ServiceError } from './errors.js'
import { parse } from './handlers.js'
import { callHubAction, hubChanged } from './hub-actions.js'
import type { Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import type { HubSession } from './sign-in.js'

const cubesKey = (workspaceId: number): string => `custom-cubes:v1:${workspaceId}`
const SAVES_PREFIX = 'custom-cubes:v1:saves:'
const SAVES_MAX = 20
const SAVES_WINDOW_SECONDS = 600
const CREW_MEMBER_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

// What the hub answers a person who may not edit this Crew Member (apps/ui/app/api/_auth). Anything else is no fault of theirs.
const ACCESS_REFUSALS = new Set(['notAuthorized', 'notMember', 'boxManagerOnly', 'missingPermission', 'featureUnavailable', 'coworkerNotFound'])

const refusedSchema = z.object({ ok: z.literal(false), error: z.string(), code: z.string().optional() })
const wornSchema = z.object({ ok: z.literal(true), look: z.looseObject({ image: z.object({ id: z.string(), url: z.string() }).optional() }).nullable() })

export async function readCustomCubes(kv: KvCommand, { workspaceId }: Caller, body: unknown): Promise<{ cubes: CustomCubeCodes }> {
    const ids = [...new Set(parse(readCustomCubesSchema, body).imageIds)]
    if (ids.length === 0) return { cubes: {} }
    const codes = await kv(['HMGET', cubesKey(workspaceId), ...ids])
    if (!Array.isArray(codes)) return { cubes: {} }
    return { cubes: Object.fromEntries(ids.flatMap((id, at) => (typeof codes[at] === 'string' ? [[id, codes[at]]] : []))) }
}

export async function saveCustomCube(kv: KvCommand, caller: Caller, hub: HubSession, crewMemberId: string, body: unknown): Promise<SavedCustomCube> {
    const cube = customCubeOf(parse(saveCustomCubeSchema, body).code)
    if (!cube) throw new ServiceError('badInput', 'This cube has a part Crew Cubed does not know. Update the app and try again.')
    await countSave(kv, caller)
    return wearCustomCube(kv, caller, hub, crewMemberId, cube)
}

// Also how a template's own cube is put on (lib/template-cubes.ts): that one is not a person's save, so it is not counted.
export async function wearCustomCube(kv: KvCommand, caller: Pick<Caller, 'workspaceId'>, hub: HubSession, crewMemberId: string, cube: CustomCube): Promise<SavedCustomCube> {
    const code = customCubeCode(cube)
    const drawn = customCubeOf(code) ?? cube
    const form = new FormData()
    form.append('image', new Blob([await cubePicture(drawn)], { type: 'image/png' }), 'cube.png')
    const image = (await dress(caller, hub, 'uploadCoworkerImage', crewMemberId, form))?.image
    if (!image) throw hubChanged('uploadCoworkerImageAction answered a look without the picture')
    await kv(['HSET', cubesKey(caller.workspaceId), image.id, code])
    return { code, image }
}

// One of our own cubes only shows once the picture is off: an uploaded one wins over it (`pickHidesPicture`).
export async function takeOffCustomCube(caller: Caller, hub: HubSession, crewMemberId: string): Promise<undefined> {
    await dress(caller, hub, 'wearCoworkerImage', crewMemberId, null)
}

// The hub checks that the person may edit this Crew Member.
async function dress(caller: Pick<Caller, 'workspaceId'>, hub: HubSession, action: 'uploadCoworkerImage' | 'wearCoworkerImage', crewMemberId: string, picture: FormData | null) {
    if (!CREW_MEMBER_ID.test(crewMemberId)) throw new ServiceError('crewMemberNotFound', 'This Crew Member no longer exists.')
    const answer = await callHubAction({ origin: hub.origin, token: hub.token, workspaceId: caller.workspaceId, send: hub.send }, action, [crewMemberId, picture], { timeoutMs: 30_000 })
    const worn = wornSchema.safeParse(answer)
    if (worn.success) return worn.data.look
    const refused = refusedSchema.safeParse(answer)
    if (!refused.success) throw hubChanged(`${action} answered in a shape the service does not read`)
    const { code, error } = refused.data
    console.error('[crew-cubed-service] a cube was refused', code ?? 'no code')
    if (code === 'notAuthenticated') throw new ServiceError('unauthenticated', 'Sign in again to continue.')
    const denied = code ? ACCESS_REFUSALS.has(code) : /access|denied|permission|forbidden/i.test(error)
    if (denied) throw new ServiceError('noBoxAccess', 'You can’t change how this Crew Member looks. Ask an admin of your workspace.')
    throw new ServiceError('hubUnavailable', 'Crew Cubed could not save this cube. Try again in a moment.')
}

async function countSave(kv: KvCommand, { userId }: Caller): Promise<void> {
    const key = `${SAVES_PREFIX}${userId}:${Math.floor(Date.now() / (SAVES_WINDOW_SECONDS * 1000))}`
    const saves = Number(await kv(['INCR', key]))
    if (saves === 1) await kv(['EXPIRE', key, SAVES_WINDOW_SECONDS])
    if (saves > SAVES_MAX) throw new ServiceError('tooManyRequests', 'That is a lot of new cubes at once. Wait a few minutes and try again.')
}

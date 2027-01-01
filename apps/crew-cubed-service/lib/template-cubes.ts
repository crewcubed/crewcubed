// [CREW-CUBED] A cube a template brings for its Crew Member (docs/crew-cubed/template-cubes.md). Added by Crew Cubed to
// its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The picture library holds 60 and is full, so a template's cube is a custom cube's code, kept with the template
// (`look` in chief/crew-leaders.json). The hub takes such a picture only from a person, so it is put on when somebody
// opens an app, once per Crew Member: taken off or changed afterwards, it stays as the person left it.
import { customCubeOf } from '@rerun/contracts'
import { z } from 'zod'

import source from '../chief/crew-leaders.json' with { type: 'json' }
import { wearCustomCube } from './custom-cubes.js'
import { ServiceError } from './errors.js'
import type { OrgCall } from './hub.js'
import type { Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import type { HubSession } from './sign-in.js'

// By name and job line together: somebody's own "Bella" is not ours to dress.
export const TEMPLATE_CUBES = new Map(source.leaders.map(leader => [`${leader.name}: ${leader.description}`, leader.look]))
const cubeFor = (agent: { name: string; description?: string | null }) => TEMPLATE_CUBES.get(`${agent.name}: ${agent.description}`)

// One look every five minutes for a workspace, whoever opens an app.
const AGAIN_SECONDS = 300
const crew = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish() })) })

export type TemplateCubesOutcome = 'notNow' | 'none' | { dressed: number; refused: number }

export async function giveTemplateCubes(org: OrgCall<'listCoworkers'>, kv: KvCommand, { workspaceId }: Pick<Caller, 'workspaceId'>, hub: HubSession): Promise<TemplateCubesOutcome> {
    if ((await kv(['SET', `template-cubes:v1:turn:${workspaceId}`, 'looking', 'NX', 'EX', AGAIN_SECONDS])) !== 'OK') return 'notNow'
    const named = crew.parse(await org('listCoworkers', { params: { workspaceId } })).agents.flatMap(agent => (code => (code ? [{ id: agent.id, code }] : []))(cubeFor(agent)))
    if (named.length === 0) return 'none'
    const givenKey = `template-cubes:v1:given:${workspaceId}`
    const given = await kv(['HMGET', givenKey, ...named.map(agent => agent.id)])
    const waiting = named.filter((_, at) => !Array.isArray(given) || typeof given[at] !== 'string')
    let [dressed, refused] = [0, 0]
    for (const { id, code } of waiting) {
        const cube = customCubeOf(code)
        if (!cube) continue
        try {
            await wearCustomCube(kv, { workspaceId }, hub, id, cube)
            await kv(['HSET', givenKey, id, code])
            dressed++
        } catch (err) {
            // Somebody who may not edit this Crew Member: the next person to open an app tries.
            if (!(err instanceof ServiceError && err.code === 'noBoxAccess')) throw err
            refused++
        }
    }
    return dressed || refused ? { dressed, refused } : 'none'
}

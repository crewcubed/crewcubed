// [CREW-CUBED] Template cards. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A coworker installed from a template wears the cube its card showed (docs/crew-cubed/template-cards.md,
// T3). The desktop app and the phone both decide it here, so both write the same cube.

import { CUBE_WORDS_BY_INDEX, cubesForNames, cubesForTemplate } from './crew-cubed-cube-props.js'
import { pickedCubeIndex, type CubeFields } from './crew-cubed-cubes.js'

export type TemplateCoworker = { id: string; name: string; templateId: string | null; look?: (CubeFields & { image?: unknown }) | null }

// The coworkers a device has seen. The first time (no list yet) every coworker is only recorded:
// one installed before this build keeps the cube it has. After that, an id not on the list is fresh.
export function noteSeenCoworkers(seen: readonly string[] | null, current: readonly string[]): { seen: string[]; fresh: string[] } {
    if (!seen) return { seen: [...current], fresh: [] }
    const known = new Set(seen)
    const fresh = current.filter(id => !known.has(id))
    return { seen: [...seen, ...fresh], fresh }
}

// The cube each of the given coworkers should now wear: those made from a template that have no
// picked cube yet and wear no library picture (a Core Crew worker already wears its cube from the
// library), matched to their name among the coworkers of the same template.
export function templateCubesToWear(agents: readonly TemplateCoworker[], ids: ReadonlySet<string>): { id: string; cube: number }[] {
    const wear: { id: string; cube: number }[] = []
    for (const agent of agents) {
        if (!ids.has(agent.id) || !agent.templateId || agent.look?.image || pickedCubeIndex(agent.look) !== null) continue
        const names = agents.filter(other => other.templateId === agent.templateId).map(other => other.name)
        const cube = cubesForTemplate(names)[agent.name.trim()]
        if (cube !== undefined) wear.push({ id: agent.id, cube })
    }
    return wear
}

// The cube each fresh coworker made in the desktop's New coworker dialog keeps: the cube of the name
// typed there (docs/crew-cubed/cube-portraits.md, P3), unless it was made from a template or already
// has a picked cube. A picture from the mini's checker does not stop it: once a cube is picked, the
// checker swaps its picture for the one picked.
export function dialogCubesToWear(agents: readonly TemplateCoworker[], ids: ReadonlySet<string>, dialogNames: readonly string[]): { id: string; cube: number }[] {
    const typed = new Set(dialogNames.map(name => name.trim()).filter(Boolean))
    const wear: { id: string; cube: number }[] = []
    for (const agent of agents) {
        const name = agent.name.trim()
        if (!ids.has(agent.id) || agent.templateId || !typed.has(name) || pickedCubeIndex(agent.look) !== null) continue
        const cube = cubesForNames([name], CUBE_WORDS_BY_INDEX)[name]
        if (cube !== undefined) wear.push({ id: agent.id, cube })
    }
    return wear
}

// [CREW-CUBED] Template cards. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A coworker installed from a template wears the cube its card showed (docs/crew-cubed/template-cards.md,
// T3). The desktop app and the phone both decide it here, so both write the same cube.

import { cubesForTemplate } from './crew-cubed-cube-props.js'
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

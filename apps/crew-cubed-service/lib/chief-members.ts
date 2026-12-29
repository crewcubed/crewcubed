// What every change that makes a Crew Member shares (lib/chief-changes.ts, lib/chief-setup.ts).
import { chiefIdOf, CUBE_NAMES, HOME_CUBE_NAMES, type OrganizationTemplate } from '@rerun/contracts'
import { z } from 'zod'

import { ChiefRefusal } from './chief-errors.js'
import { HIDDEN_TEXT, oneLine, tidy, visible } from './chief-text.js'
import type { InstallEntry } from './depts.js'
import { HubFailed, type ApprovedCall, type ChiefCall } from './hub.js'

export const WRITE_TIMEOUT_MS = 55_000

// Every field the hub would also take (tools, models, apps, a setup script) is left out: the input is refused if it has one.
export const memberFields = (instructionsMax: number) => ({
    name: oneLine(60).describe('Its name.'),
    description: oneLine(200).describe('One line on what it does.'),
    instructions: z.string().max(instructionsMax).transform(tidy).pipe(z.string().min(40).refine(visible, HIDDEN_TEXT)).describe('Its full instructions in markdown, written for this company: who it is, what it owns, how it works, what it never does. An admin reads them before it is made.'),
})

export type Cube = { id: string; name: string }

export const crewAnswer = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), space_id: z.string().nullish() })) })
const createdAnswer = z.looseObject({ name: z.string(), active: z.boolean() })
export const createAccess = z.object({ settings: z.object({ features: z.looseObject({ createCoworkers: z.boolean().optional() }) }) })
const cubePictures = z.object({ images: z.array(z.object({ id: z.string(), name: z.string() })) })
const wearers = z.object({ agents: z.array(z.looseObject({ look: z.unknown() })) })
const wornPicture = z.looseObject({ image: z.looseObject({ id: z.string() }) })

// The cube picture a new Crew Member wears: its namesake's, else one nobody here wears yet, never a lead's. The Home Crew's
// cubes are for a Personal workspace only, and the library's product agents (Zee, Otto, …) are no cubes: they are kept
// for paid templates (Jason, 2026-12-29). Our apps draw a cube for one without a picture; the hub's web page shows initials.
export function cubePictureFor(name: string, library: unknown, crew: unknown, personal: boolean, given: readonly (Cube | null)[] = []): Cube | null {
    const pictures = cubePictures.safeParse(library)
    if (!pictures.success) return null
    const plain = (text: string) => text.trim().toLowerCase()
    const offered = new Set(CUBE_NAMES.filter(cube => cube !== 'Chief' && cube !== 'Butler' && (personal || !HOME_CUBE_NAMES.some(home => home === cube))).map(plain))
    const cubes = pictures.data.images.filter(image => offered.has(plain(image.name)))
    const namesake = cubes.find(image => plain(image.name) === plain(name))
    if (namesake) return namesake
    const worn = new Set(
        wearers.parse(crew).agents.flatMap(({ look }) => {
            const picture = wornPicture.safeParse(look)
            return picture.success ? [picture.data.image.id] : []
        }),
    )
    for (const cube of given) if (cube) worn.add(cube.id)
    const free = cubes.filter(image => !worn.has(image.id))
    const pool = free.length ? free : cubes
    return pool[Math.floor(Math.random() * pool.length)] ?? null
}

// A second lead (Chief, or Butler in a Personal workspace) would be taken for the real one, by people and by our own lists.
export function refuseSecondChief(name: string, description: string): void {
    if (chiefIdOf([{ id: 'new', name, description }])) throw new ChiefRefusal('refused', 'A workspace has one lead. Give the Crew Member another name and description.')
}

type NewCrewMember = { name: string; description: string; instructions: string; spaceId: string; cube: Cube | null }
export async function createCrewMember(org: ApprovedCall, workspaceId: number, { name, description, instructions, spaceId, cube }: NewCrewMember): Promise<z.infer<typeof createdAnswer>> {
    return createdAnswer.parse(await org('createCoworker', { params: { workspaceId }, body: { name, description, soul: instructions, spaceId, ...(cube ? { imageId: cube.id } : {}) }, timeoutMs: WRITE_TIMEOUT_MS }))
}

// The workspace reads nothing of a Crew Member that is switched off: it answers one of these instead.
const OFF_REASONS = ['coworkerSwitchedOffByHand', 'coworkerInactiveNoSlot', 'templateSubscriptionEnded']
export const isSwitchedOff = (err: unknown): boolean => err instanceof HubFailed && err.reason !== undefined && OFF_REASONS.includes(err.reason)

type Reading = { org: ChiefCall; workspaceId: number; reserve(hubCalls: number): Promise<void> }

export type Arrived = { id: string; name: string; on: boolean }
// The hub answers an install the same when some of a Core Crew could not be made, or were made switched off: who.
// `here` is null when the crew could not be read.
export async function arrivals(ctx: Reading, template: OrganizationTemplate, { coworkerIds }: InstallEntry): Promise<{ notes: string[]; here: Arrived[] | null }> {
    const { workspaceId } = ctx
    try {
        await ctx.reserve(1 + coworkerIds.length)
        const crew = crewAnswer.parse(await ctx.org('listCoworkers', { params: { workspaceId } })).agents
        const here = crew.filter(agent => coworkerIds.includes(agent.id))
        const missing = template.coworkers.filter(member => !here.some(agent => agent.name.trim().toLowerCase() === member.name.trim().toLowerCase())).map(member => member.name)
        const on = await Promise.all(here.map(agent => ctx.org('getCoworker', { params: { workspaceId, coworkerId: agent.id } }).then(() => true, err => !isSwitchedOff(err))))
        const off = here.filter((_, i) => !on[i]).map(agent => agent.name)
        const notes = [
            ...(missing.length ? [`Not made: ${missing.join(', ')}. Adding the Core Crew again does not bring them: ask for each as a new Crew Member.`] : []),
            ...(off.length ? [`Switched off, because the plan has no free Crew Member slot: ${off.join(', ')}.`] : []),
        ]
        return { notes, here: here.map((agent, i) => ({ id: agent.id, name: agent.name, on: on[i] === true })) }
    } catch {
        return { notes: coworkerIds.length < template.coworkers.length ? [`Only ${coworkerIds.length} of its ${template.coworkers.length} Crew Members were made: look at who is there.`] : [], here: null }
    }
}

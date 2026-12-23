// One-Card Setup (docs/crew-cubed/designs/chief-setup-and-coach.md): new Depts., one Core Crew and a few Crew Members of the
// customer's own, on one card. Many writes behind one tap, so it says what was made and what was not when one fails.
import { newDeptSchema, sameDeptName } from '@rerun/contracts'
import { z } from 'zod'

import type { Change } from './chief-changes.js'
import { ChiefRefusal } from './chief-errors.js'
import { createAccess, createCrewMember, crewAnswer, cubePictureFor, memberFields, refuseSecondChief, WRITE_TIMEOUT_MS, type Cube } from './chief-members.js'
import { clearlyRefused, PartlyMade } from './chief-partly.js'
import { HIDDEN_TEXT, row, visibleLine } from './chief-text.js'
import { coreTemplates, installDept, installOne, listBoxes, type Box } from './depts.js'

// The apps wait 130 seconds for an approval. No write starts later than this, and each may take WRITE_TIMEOUT_MS.
export const SETUP_START_MS = 65_000
const DEPTS_MAX = 4
const MEMBERS_MAX = 4

const deptName = newDeptSchema.shape.name.refine(visibleLine, HIDDEN_TEXT)
const inDept = deptName.describe('The Dept. it goes to, by its name: one there already, or one of newDepts.')

const setupInput = z
    .strictObject({
        newDepts: z.array(deptName).max(DEPTS_MAX).default([]).describe('Names of Depts. to add. Leave it out when those there are enough.'),
        coreCrew: z.strictObject({ templateId: z.string().min(1).describe('From crew_list_templates.'), dept: inDept }).optional(),
        members: z.array(z.strictObject({ ...memberFields(8_000), dept: inDept })).max(MEMBERS_MAX).default([]).describe('Crew Members the Core Crew lacks, only those the business needs.'),
    })
    .refine(({ newDepts, coreCrew, members }) => Boolean(coreCrew) || members.length > 0 || newDepts.length > 1, 'asks for too little. Use the tool for that one thing.')
// `cubes`: settled at the asking, one for each of members.
type SetupInput = z.infer<typeof setupInput> & { cubes?: (Cube | null)[] }

const refuse = (text: string) => new ChiefRefusal('refused', text)
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const count = (many: number, one: string, more: string) => `${many} ${many === 1 ? one : more}`

export const setUp: Change<SetupInput> = {
    input: setupInput as unknown as z.ZodType<SetupInput>,
    writeCalls: ({ newDepts, coreCrew, members }) => (newDepts.length ? 2 : 0) + (coreCrew ? 1 : 0) + members.length,
    async prepare(ctx, asked) {
        const { newDepts, coreCrew, members } = asked
        await ctx.reserve(5)
        const [boxes, crewRead, access, library, templates] = await Promise.all([
            listBoxes(ctx.org, ctx.workspaceId),
            ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } }),
            ctx.org('getWorkspaceAccess', { params: { workspaceId: ctx.workspaceId } }),
            asked.cubes || !members.length ? null : ctx.org('listCoworkerImages').catch(() => null),
            coreCrew ? coreTemplates(ctx.org) : [],
        ])
        if (members.length && createAccess.parse(access).settings.features.createCoworkers === false) throw refuse('New Crew Members are switched off for this workspace.')
        for (const [i, name] of newDepts.entries()) {
            if (boxes.some(box => sameDeptName(box.name, name))) throw refuse(`A Dept. called ${name} already exists. Leave it out of newDepts and use it.`)
            if (newDepts.slice(0, i).some(earlier => sameDeptName(earlier, name))) throw refuse(`newDepts names ${name} twice.`)
        }
        const all: Box[] = [...boxes, ...newDepts.map(name => ({ id: `new:${name}`, name, coworkerCount: 0 }))]
        const deptOf = (name: string): Box => {
            const found = all.find(box => sameDeptName(box.name, name))
            if (!found) throw refuse(`There is no Dept. called ${name}. Add it to newDepts, or take one from crew_list_depts.`)
            // Two of one name: refused, as the hub finds a Dept. by its name.
            return installDept(all, found.id) as Box
        }

        const template = coreCrew && templates.find(entry => entry.id === coreCrew.templateId)
        if (coreCrew && !template) throw refuse('That template is not in the Crew Cubed library.')
        const crewDept = coreCrew && deptOf(coreCrew.dept)
        const crew = crewAnswer.parse(crewRead).agents
        const taken = [...crew.map(agent => ({ name: agent.name, dept: agent.space_id })), ...(template?.coworkers ?? []).map(member => ({ name: member.name, dept: crewDept?.id }))]
        const cubes: (Cube | null)[] = []
        const joining = members.map((member, i) => {
            const dept = deptOf(member.dept)
            refuseSecondChief(member.name, member.description)
            if (taken.some(other => other.dept === dept.id && same(other.name, member.name))) throw refuse(`${dept.name} would have two Crew Members called ${member.name}. Take another name.`)
            if (members.slice(0, i).some(earlier => same(earlier.name, member.name))) throw refuse(`members names ${member.name} twice.`)
            taken.push({ name: member.name, dept: dept.id })
            const cube = asked.cubes ? (asked.cubes[i] ?? null) : cubePictureFor(member.name, library, crewRead, cubes)
            cubes.push(cube)
            return { ...member, dept, cube }
        })

        const total = joining.length + (template?.coworkers.length ?? 0)
        return {
            input: { ...asked, cubes },
            card: {
                title: total ? `Set up ${count(total, 'Crew Member', 'Crew Members')}` : `Add ${count(newDepts.length, 'Dept.', 'Depts.')}`,
                rows: [
                    ...(newDepts.length ? [row('New Depts.', newDepts.join('\n'))] : []),
                    ...(template && crewDept ? [row('Core Crew', `${template.name}, in ${crewDept.name}`), row('Its Crew Members', template.coworkers.map(member => (member.role ? `${member.name}: ${member.role}` : member.name)).join('\n') || 'None')] : []),
                    ...joining.flatMap(({ name, description, dept, cube, instructions }) => [row(name, `${description}\nIn ${dept.name}${cube ? `, with the cube ${cube.name}` : ''}`), row(`Instructions of ${name}`, instructions, true)]),
                ],
                note: 'Each starts switched on while your plan has a free slot, and can use the apps you shared with everyone.',
            },
            async run(org) {
                const started = Date.now()
                const made: string[] = []
                const switchedOff: string[] = []
                let ids = new Map(boxes.map(box => [box.name, box.id]))
                const steps: { what: string; make(): Promise<string> }[] = [
                    ...(newDepts.length
                        ? [
                              {
                                  what: `the ${newDepts.length === 1 ? 'Dept.' : 'Depts.'} ${newDepts.join(', ')}`,
                                  async make() {
                                      await org('createBoxes', { params: { workspaceId: ctx.workspaceId }, body: { names: newDepts } })
                                      return this.what
                                  },
                              },
                          ]
                        : []),
                    ...(template && crewDept
                        ? [
                              {
                                  what: template.name,
                                  async make() {
                                      const { alreadyInstalled } = await installOne(org, ctx.workspaceId, template.id, crewDept, WRITE_TIMEOUT_MS)
                                      return alreadyInstalled ? `${template.name} (it was here already)` : template.name
                                  },
                              },
                          ]
                        : []),
                    ...joining.map(({ name, description, instructions, dept, cube }) => ({
                        what: name,
                        async make() {
                            if (!ids.has(dept.name)) ids = new Map((await listBoxes(ctx.org, ctx.workspaceId)).map(box => [box.name, box.id]))
                            const spaceId = ids.get(dept.name)
                            if (!spaceId) throw refuse(`The Dept. ${dept.name} is not there.`)
                            const { active } = await createCrewMember(org, ctx.workspaceId, { name, description, instructions, spaceId, cube })
                            if (!active) switchedOff.push(name)
                            return name
                        },
                    })),
                ]
                const outcome = () => `${made.length ? `Made: ${made.join(', ')}.` : 'Nothing was made.'}${switchedOff.length ? ` Switched off, because the plan has no free Crew Member slot: ${switchedOff.join(', ')}.` : ''}`
                for (const [i, step] of steps.entries()) {
                    const rest = steps.slice(i + 1).map(({ what }) => what)
                    if (Date.now() - started > SETUP_START_MS) throw new PartlyMade(`${outcome()} It took too long, so the rest was not started: ${[step.what, ...rest].join(', ')}. Ask for those again.`, false)
                    try {
                        made.push(await step.make())
                    } catch (err) {
                        const refused = clearlyRefused(err)
                        console.error('[crew-cubed-service] chief setup stopped', ctx.workspaceId, i, err instanceof Error ? err.name : 'unknown')
                        throw new PartlyMade(`${outcome()} ${refused ? `Your workspace refused ${step.what}.` : `No clear answer for ${step.what}: look at what is there first.`}${rest.length ? ` Not started: ${rest.join(', ')}.` : ''}`, !refused)
                    }
                }
                return outcome()
            },
        }
    },
}

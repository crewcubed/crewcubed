// One-Card Setup (docs/crew-cubed/designs/chief-setup-and-coach.md): new Depts., one Core Crew and a few Crew Members of the
// customer's own, on one card. Many writes behind one tap, so it says what was made and what was not when one fails.
import { newDeptSchema, sameDeptName } from '@rerun/contracts'
import { z } from 'zod'

import type { Change } from './chief-changes.js'
import { ChiefRefusal } from './chief-errors.js'
import { arrivals, createAccess, createCrewMember, crewAnswer, cubePictureFor, memberFields, refuseSecondChief, WRITE_TIMEOUT_MS, type Arrived, type Cube } from './chief-members.js'
import { clearlyRefused, PartlyMade } from './chief-partly.js'
import { HIDDEN_TEXT, row, visibleLine } from './chief-text.js'
import { wearOwnCubes } from './core-cubes.js'
import { JOB_READS, lacksJobs, withJobs } from './core-jobs.js'
import { coreTemplates, installDept, installOne, listBoxes, type Box } from './depts.js'

// The apps wait 130 seconds for an approval: 20 for the reads before, this long to start the last write, WRITE_TIMEOUT_MS for it.
export const SETUP_START_MS = 50_000
const MOVE_TIMEOUT_MS = 20_000
// The Home Crew has five, each with a Wing of its own.
const DEPTS_MAX = 5
const MEMBERS_MAX = 4
const PLACES_MAX = 12

const deptName = newDeptSchema.shape.name.refine(visibleLine, HIDDEN_TEXT)
const inDept = deptName.describe('The Dept. it goes to, by its name: one there already, or one of newDepts.')

const setupInput = z
    .strictObject({
        newDepts: z.array(deptName).max(DEPTS_MAX).default([]).describe('Names of Depts. to add. Leave it out when those there are enough.'),
        coreCrew: z
            .strictObject({
                templateId: z.string().min(1).describe('From crew_list_templates.'),
                dept: inDept,
                places: z
                    .array(z.strictObject({ member: z.string().min(1).max(60).describe('One of the Core Crew, by its name in the template.'), dept: inDept }))
                    .max(PLACES_MAX)
                    .optional()
                    .describe('Who of the Core Crew goes to another Dept. than dept, by the work it does. The others go to dept.'),
            })
            .optional(),
        members: z.array(z.strictObject({ ...memberFields(8_000), dept: inDept })).max(MEMBERS_MAX).default([]).describe('Crew Members the Core Crew lacks, only those the business needs.'),
    })
    .refine(({ newDepts, coreCrew, members }) => Boolean(coreCrew) || members.length > 0 || newDepts.length > 1, 'asks for too little. Use the tool for that one thing.')
// `cubes`: settled at the asking, one for each of members.
type SetupInput = z.infer<typeof setupInput> & { cubes?: (Cube | null)[] }

const refuse = (text: string) => new ChiefRefusal('refused', text)
const madeDepts = z.object({ boxes: z.array(z.object({ spaceId: z.string(), name: z.string() })) })
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const count = (many: number, one: string, more: string) => `${many} ${many === 1 ? one : more}`

class DeptsMissing extends ChiefRefusal {
    constructor(names: string[]) {
        super('refused', `the ${names.length === 1 ? 'Dept.' : 'Depts.'} ${names.join(', ')}`)
    }
}

export const setUp: Change<SetupInput> = {
    input: setupInput as unknown as z.ZodType<SetupInput>,
    writeCalls: ({ newDepts, coreCrew, members }) => (newDepts.length ? 2 : 0) + (coreCrew ? 1 : 0) + (coreCrew?.places?.length ?? 0) + members.length,
    async prepare(ctx, asked) {
        const { newDepts, coreCrew, members } = asked
        await ctx.reserve(5)
        const [boxes, crewRead, access, library, templates] = await Promise.all([
            listBoxes(ctx.org, ctx.workspaceId),
            ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } }),
            ctx.org('getWorkspaceAccess', { params: { workspaceId: ctx.workspaceId } }),
            asked.cubes || !members.length ? null : ctx.org('listCoworkerImages').catch(() => null),
            coreCrew ? coreTemplates(ctx.org, ctx.workspaceId, ctx.personal ? 'personal' : 'work') : [],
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

        const found = coreCrew && templates.find(entry => entry.id === coreCrew.templateId)
        if (coreCrew && !found) throw refuse('That template is not in the Crew Cubed library.')
        if (found && lacksJobs(found)) await ctx.reserve(JOB_READS)
        const template = found && (await withJobs(ctx.org, found))
        const crewDept = coreCrew && deptOf(coreCrew.dept)
        const crew = crewAnswer.parse(crewRead).agents
        if (template?.coworkers.length && template.coworkers.every(member => crew.some(agent => same(agent.name, member.name)))) throw refuse(`${template.name} is in this workspace already, by the names of its Crew Members. Leave it out.`)
        const places = new Map<string, Box>()
        for (const { member, dept } of coreCrew?.places ?? []) {
            const placed = template?.coworkers.find(entry => same(entry.name, member))
            if (!template || !placed) throw refuse(`${template?.name ?? 'That Core Crew'} has nobody called ${member}. It has ${template?.coworkers.map(entry => entry.name).join(', ')}.`)
            if (places.has(placed.name)) throw refuse(`places names ${placed.name} twice.`)
            places.set(placed.name, deptOf(dept))
        }
        const placeOf = (name: string) => places.get(name) ?? crewDept
        const moving = [...places].filter(([, dept]) => dept.id !== crewDept?.id)
        for (const [name, dept] of moving) if (crew.some(agent => agent.space_id === dept.id && same(agent.name, name))) throw refuse(`${dept.name} already has a Crew Member called ${name}. Take another Dept.`)
        const taken = [...crew.map(agent => ({ name: agent.name, dept: agent.space_id })), ...(template?.coworkers ?? []).map(member => ({ name: member.name, dept: placeOf(member.name)?.id }))]
        const cubes: (Cube | null)[] = []
        const joining = members.map((member, i) => {
            const dept = deptOf(member.dept)
            refuseSecondChief(member.name, member.description)
            if (taken.some(other => other.dept === dept.id && same(other.name, member.name))) throw refuse(`${dept.name} would have two Crew Members called ${member.name}. Take another name.`)
            if (members.slice(0, i).some(earlier => same(earlier.name, member.name))) throw refuse(`members names ${member.name} twice.`)
            taken.push({ name: member.name, dept: dept.id })
            const cube = asked.cubes ? (asked.cubes[i] ?? null) : cubePictureFor(member.name, library, crewRead, ctx.personal === true, cubes)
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
                    ...(template && crewDept ? [row(ctx.personal ? 'Home Crew' : 'Core Crew', moving.length ? template.name : `${template.name}, in ${crewDept.name}`), row('Its Crew Members', template.coworkers.map(member => `${member.name}${moving.length ? `, in ${placeOf(member.name)?.name}` : ''}${member.role ? `: ${member.role}` : ''}`).join('\n') || 'None')] : []),
                    ...joining.flatMap(({ name, description, dept, cube, instructions }) => [row(name, `${description}\nIn ${dept.name}${cube ? `, with the cube ${cube.name}` : ''}`), row(`Instructions of ${name}`, instructions, true)]),
                ],
                note: 'Each starts switched on while your plan has a free slot, and can use the apps you shared with everyone.',
            },
            async run(org) {
                const started = Date.now()
                const made: string[] = []
                const switchedOff: string[] = []
                const notes: string[] = []
                let arrived: Arrived[] | null | undefined
                const ids = new Map(boxes.map(box => [box.name, box.id]))
                // Each puts what it made in `made`, before it may throw.
                const steps: { what: string; make(): Promise<unknown> }[] = [
                    ...(newDepts.length
                        ? [
                              {
                                  what: `the ${newDepts.length === 1 ? 'Dept.' : 'Depts.'} ${newDepts.join(', ')}`,
                                  async make() {
                                      // The hub answers 200 when only some were made.
                                      const { boxes: there } = madeDepts.parse(await org('createBoxes', { params: { workspaceId: ctx.workspaceId }, body: { names: newDepts } }))
                                      for (const name of newDepts) {
                                          const box = there.find(entry => sameDeptName(entry.name, name))
                                          if (!box) continue
                                          ids.set(name, box.spaceId)
                                          made.push(`the Dept. ${name}`)
                                      }
                                      const missing = newDepts.filter(name => !ids.has(name))
                                      if (missing.length) throw new DeptsMissing(missing)
                                  },
                              },
                          ]
                        : []),
                    ...(template && crewDept
                        ? [
                              {
                                  what: template.name,
                                  async make() {
                                      const entry = await installOne(org, ctx.workspaceId, template.id, crewDept, WRITE_TIMEOUT_MS)
                                      if (entry.alreadyInstalled) return notes.push(`${template.name} was in this workspace already, so it was not added to ${crewDept.name}.`)
                                      made.push(template.name)
                                      const [came] = await Promise.all([arrivals(ctx, template, entry), wearOwnCubes(ctx.org, org, ctx.workspaceId, entry.coworkerIds)])
                                      arrived = came.here
                                      notes.push(...came.notes)
                                  },
                              },
                          ]
                        : []),
                    // The hub puts a whole template in one Dept.: those who belong elsewhere move right after. One that cannot
                    // move is there and works, so it is said and the rest goes on.
                    ...(moving.length
                        ? [
                              {
                                  what: `moving ${moving.map(([name, dept]) => `${name} to ${dept.name}`).join(', ')}`,
                                  async make() {
                                      if (arrived === undefined) return
                                      const said = { refused: [] as string[], unclear: [] as string[], off: [] as string[] }
                                      // One after another: each move makes the hub write its whole map of who is in which Dept.
                                      for (const [name, dept] of moving) {
                                          const member = arrived?.find(agent => same(agent.name, name))
                                          // Never made: arrivals() said so.
                                          if (arrived && !member) continue
                                          const spaceId = ids.get(dept.name)
                                          const timeoutMs = Math.min(MOVE_TIMEOUT_MS, started + SETUP_START_MS + WRITE_TIMEOUT_MS - Date.now())
                                          if (member && !member.on) said.off.push(name)
                                          else if (!member || !spaceId || timeoutMs <= 0) said.refused.push(name)
                                          else await org('updateCoworker', { params: { workspaceId: ctx.workspaceId, coworkerId: member.id }, body: { spaceId }, timeoutMs }).catch(err => (clearlyRefused(err) ? said.refused : said.unclear).push(name))
                                      }
                                      const main = crewDept?.name
                                      if (said.off.length) notes.push(`In ${main} for now, because one that is switched off cannot move: ${said.off.join(', ')}.`)
                                      if (said.refused.length) notes.push(`Not moved, so still in ${main}: ${said.refused.join(', ')}.`)
                                      if (said.unclear.length) notes.push(`No clear answer on moving ${said.unclear.join(', ')}: look at the Dept.`)
                                  },
                              },
                          ]
                        : []),
                    ...joining.map(({ name, description, instructions, dept, cube }) => ({
                        what: name,
                        async make() {
                            const spaceId = ids.get(dept.name)
                            if (!spaceId) throw refuse(`The Dept. ${dept.name} is not there.`)
                            const { active } = await createCrewMember(org, ctx.workspaceId, { name, description, instructions, spaceId, cube })
                            made.push(name)
                            if (!active) switchedOff.push(name)
                        },
                    })),
                ]
                const outcome = () => `${made.length ? `Made: ${made.join(', ')}.` : 'Nothing was made.'}${switchedOff.length ? ` Switched off, because the plan has no free Crew Member slot: ${switchedOff.join(', ')}.` : ''}${notes.map(note => ` ${note}`).join('')}`
                for (const [i, step] of steps.entries()) {
                    const rest = steps.slice(i + 1).map(({ what }) => what)
                    if (Date.now() - started > SETUP_START_MS) throw new PartlyMade(`${outcome()} It took too long, so the rest was not started: ${[step.what, ...rest].join(', ')}. Ask for those again.`, false)
                    try {
                        await step.make()
                    } catch (err) {
                        const refused = clearlyRefused(err)
                        const what = err instanceof DeptsMissing ? err.message : step.what
                        console.error('[crew-cubed-service] chief setup stopped', ctx.workspaceId, i, err instanceof Error ? err.name : 'unknown')
                        throw new PartlyMade(`${outcome()} ${refused ? `Your workspace refused ${what}.` : `No clear answer for ${what}: look at what is there first.`}${rest.length ? ` Not started: ${rest.join(', ')}.` : ''}`, !refused)
                    }
                }
                return outcome()
            },
        }
    },
}

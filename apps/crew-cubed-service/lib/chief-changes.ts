// What Chief may ask to change (docs/crew-cubed/designs/chief-approvals.md): each change is prepared with reads only, for
// the card an admin sees, and made by `run`, which only the approve route calls (lib/chief-requests.ts).
import { newDeptSchema, renameDeptSchema, sameDeptName, type ChiefRequest } from '@rerun/contracts'
import { z } from 'zod'

import { ChiefRefusal } from './chief-errors.js'
import { wearOwnCubes } from './core-cubes.js'
import { JOB_READS, lacksJobs, withJobs } from './core-jobs.js'
import { coreTemplates, crewNames, installDept, installOne, listBoxes, listed, type Box } from './depts.js'
import type { ApprovedCall, ChiefCall } from './hub.js'
import { arrivals, createAccess, createCrewMember, crewAnswer, cubePictureFor, memberFields, refuseSecondChief, WRITE_TIMEOUT_MS, type Cube } from './chief-members.js'
import { HIDDEN_TEXT, row, visibleLine } from './chief-text.js'
import { CREW_CHANGES, type CrewChangeKind } from './chief-crew-changes.js'
import { NEWEST_CHANGES, type NewestChangeKind } from './chief-next-changes.js'
import { setUp } from './chief-setup.js'
import type { Person } from './person.js'

export type ChangeContext = {
    org: ChiefCall
    workspaceId: number
    // Chief, by his link: never the target of a change.
    chiefId: string | null
    // Whether this workspace has the changes of lib/chief-crew-changes.ts, and the newest (NEXT_CHANGES).
    crewTools: boolean
    nextTools: boolean
    // A Personal workspace, led by Butler: its templates are the Home Crews (lib/workspace-kind.ts).
    personal?: boolean
    // Takes hub calls from the chief key's budget before they are made; throws a `limited` refusal.
    reserve(hubCalls: number): Promise<void>
}

type Card = Pick<ChiefRequest, 'title' | 'rows' | 'note'>
// `landed`: for a write the hub does in several steps, so its no may come after the change: what is so now, or null.
// `input`: what was asked, with what was settled at the asking (the cube), so a second look settles it the same way.
// `again`: the words of a second card, for what cannot be undone: only its approval runs the change.
// `declined`: what a no does, for a change where it does something.
export type Prepared<I> = { input: I; card: Card; again?: Pick<Card, 'title' | 'note'>; run(org: ApprovedCall, person: Person): Promise<string>; declined?(person: Person): Promise<string>; landed?(): Promise<string | null> }
export type Change<I> = { input: z.ZodType<I>; writeCalls: number | ((input: I) => number); prepare(ctx: ChangeContext, input: I): Promise<Prepared<I>> }

const SWITCH_STEPS = 'They start switched on while the plan has a free Crew Member slot for each. An admin can switch any of them off or on from the Crew Member menu on the phone or the desktop.'

// A Chief on rules before v5 still sends it. An admin's tap decides now.
const confirmed = z.boolean().optional().describe('Not used.')

const deptOf = (boxes: Box[], deptId: string): Box => {
    const dept = boxes.find(box => box.id === deptId)
    if (!dept) throw new ChiefRefusal('refused', 'This Dept. no longer exists.')
    return dept
}

// --- a Core Crew into a Dept. ----------------------------------------------------------------------------

const installInput = z.strictObject({ templateId: z.string().min(1), deptId: z.string().min(1).describe('The Dept. to add it to, from crew_list_depts.'), confirmed })

const installTemplate: Change<z.infer<typeof installInput>> = {
    input: installInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(2)
        const [templates, boxes] = await Promise.all([coreTemplates(ctx.org, ctx.workspaceId, ctx.personal ? 'personal' : 'work'), listBoxes(ctx.org, ctx.workspaceId)])
        const found = templates.find(entry => entry.id === input.templateId)
        if (!found) throw new ChiefRefusal('refused', 'That template is not in the Crew Cubed library.')
        const dept = installDept(boxes, input.deptId) as Box
        // The Home Crew also comes one by one: nobody is added twice.
        const here = ctx.personal ? await ctx.reserve(1).then(() => crewNames(ctx.org, ctx.workspaceId)) : new Set<string>()
        const already = ctx.personal ? found.coworkers.filter(member => here.has(member.name.trim().toLowerCase())).map(member => member.name) : []
        if (already.length) throw new ChiefRefusal('refused', `${listed(already)} ${already.length === 1 ? 'is' : 'are'} already in this crew.${already.length < found.coworkers.length ? ' Offer the others one by one, each from a template of their own.' : ''}`)
        if (lacksJobs(found)) await ctx.reserve(JOB_READS)
        const template = await withJobs(ctx.org, found)
        return {
            input,
            card: {
                title: `Add ${template.name} to ${dept.name}`,
                rows: [row(ctx.personal ? 'Home Crew' : 'Core Crew', template.name), row('Dept.', dept.name), row('Crew Members', template.coworkers.map(member => (member.role ? `${member.name}: ${member.role}` : member.name)).join('\n') || 'None')],
                note: 'They start switched on while your plan has a free slot for each.',
            },
            async run(org) {
                const entry = await installOne(org, ctx.workspaceId, template.id, dept, WRITE_TIMEOUT_MS)
                if (entry.alreadyInstalled) return `${template.name} is already in this workspace. Nothing changed.`
                const names = template.coworkers.map(member => member.name)
                await wearOwnCubes(ctx.org, org, ctx.workspaceId, entry.coworkerIds)
                return [`Added ${template.name} to the Dept. ${dept.name}${names.length ? `: ${names.join(', ')}` : ''}.`, ...(await arrivals(ctx, template, entry)).notes, SWITCH_STEPS].join(' ')
            },
        }
    },
}

// --- a Dept. ---------------------------------------------------------------------------------------------

const createDeptInput = z.strictObject({ name: newDeptSchema.shape.name.refine(visibleLine, HIDDEN_TEXT) })

const createDept: Change<z.infer<typeof createDeptInput>> = {
    input: createDeptInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(1)
        if ((await listBoxes(ctx.org, ctx.workspaceId)).some(box => sameDeptName(box.name, input.name))) throw new ChiefRefusal('refused', `A Dept. called ${input.name} already exists.`)
        return {
            input,
            card: { title: `Add the Dept. ${input.name}`, rows: [row('New Dept.', input.name)], note: 'It starts empty.' },
            async run(org) {
                await org('createBoxes', { params: { workspaceId: ctx.workspaceId }, body: { names: [input.name] } })
                return `Added the Dept. ${input.name}.`
            },
        }
    },
}

const renameInput = z.strictObject({ deptId: z.string().min(1).describe('The Dept. to rename, from crew_list_depts.'), name: renameDeptSchema.shape.name.refine(visibleLine, HIDDEN_TEXT) })

const renameDept: Change<z.infer<typeof renameInput>> = {
    input: renameInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(1)
        const boxes = await listBoxes(ctx.org, ctx.workspaceId)
        const dept = deptOf(boxes, input.deptId)
        if (boxes.some(box => box.id !== dept.id && sameDeptName(box.name, input.name))) throw new ChiefRefusal('refused', `A Dept. called ${input.name} already exists.`)
        return {
            input,
            card: { title: `Rename the Dept. ${dept.name}`, rows: [row('Name now', dept.name), row('New name', input.name)], note: 'Its Crew Members stay as they are.' },
            async run(org) {
                await org('renameBox', { params: { workspaceId: ctx.workspaceId, boxId: dept.id }, body: { name: input.name } })
                return `The Dept. is now called ${input.name}.`
            },
        }
    },
}

// --- a Crew Member ---------------------------------------------------------------------------------------

const createMemberInput = z.strictObject({ deptId: z.string().min(1).describe('The Dept. it goes to, from crew_list_depts.'), ...memberFields(20_000), confirmed })
type MemberInput = z.infer<typeof createMemberInput> & { cube?: Cube | null }

const createMember: Change<MemberInput> = {
    input: createMemberInput,
    writeCalls: 1,
    async prepare(ctx, asked) {
        await ctx.reserve(asked.cube === undefined ? 4 : 3)
        const [boxes, crew, access, library] = await Promise.all([
            listBoxes(ctx.org, ctx.workspaceId),
            ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } }),
            ctx.org('getWorkspaceAccess', { params: { workspaceId: ctx.workspaceId } }),
            // A picture is no reason to refuse the Crew Member.
            asked.cube === undefined ? ctx.org('listCoworkerImages').catch(() => null) : null,
        ])
        const { deptId, name, description, instructions } = asked
        if (createAccess.parse(access).settings.features.createCoworkers === false) throw new ChiefRefusal('refused', 'New Crew Members are switched off for this workspace.')
        const dept = deptOf(boxes, deptId)
        refuseSecondChief(name, description)
        const twin = crewAnswer.parse(crew).agents.find(agent => agent.space_id === dept.id && agent.name.trim().toLowerCase() === name.toLowerCase())
        if (twin) throw new ChiefRefusal('refused', `${dept.name} already has a Crew Member called ${twin.name}. Nothing changed.`)
        const cube = asked.cube === undefined ? cubePictureFor(name, library, crew, ctx.personal === true) : asked.cube
        return {
            input: { deptId, name, description, instructions, cube },
            card: {
                title: `Add ${name} to ${dept.name}`,
                rows: [row('Name', name), row('Dept.', dept.name), row('What it does', description), ...(cube ? [row('Cube', cube.name)] : []), row('Instructions', instructions, true)],
                note: 'It starts switched on while your plan has a free slot, and can use the apps you shared with everyone.',
            },
            async run(org) {
                const made = await createCrewMember(org, ctx.workspaceId, { name, description, instructions, spaceId: dept.id, cube })
                return `${made.name} is now in the Dept. ${dept.name}, ${made.active ? 'switched on' : 'switched off, because the plan has no free Crew Member slot'}.`
            },
        }
    },
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each change checks its own input
export const CHIEF_CHANGES: Record<string, Change<any>> = { createMember, installTemplate, createDept, renameDept, setUp, ...CREW_CHANGES, ...NEWEST_CHANGES }
export type ChangeKind = 'createMember' | 'installTemplate' | 'createDept' | 'renameDept' | 'setUp' | CrewChangeKind | NewestChangeKind
// The newest, tried in a few workspaces before everybody's (CHIEF_NEXT_ROLLOUT).
export const NEXT_CHANGES: ReadonlySet<string> = new Set(Object.keys(NEWEST_CHANGES))

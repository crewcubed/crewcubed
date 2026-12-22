// What Chief may ask to change (docs/crew-cubed/designs/chief-approvals.md): each change is prepared with reads only, for
// the card an admin sees, and made by `run`, which only the approve route calls (lib/chief-requests.ts).
import { chiefIdOf, CUBE_NAMES, newDeptSchema, renameDeptSchema, sameDeptName, type ChiefRequest } from '@rerun/contracts'
import { z } from 'zod'

import { ChiefRefusal } from './chief-errors.js'
import { coreTemplates, installDept, installOne, listBoxes, type Box } from './depts.js'
import type { ApprovedCall, ChiefCall } from './hub.js'

export type ChangeContext = {
    org: ChiefCall
    workspaceId: number
    // Takes hub calls from the chief key's budget before they are made; throws a `limited` refusal.
    reserve(hubCalls: number): Promise<void>
}

type Card = Pick<ChiefRequest, 'title' | 'rows' | 'note'>
// `input`: what was asked, with what was settled at the asking (the cube), so a second look settles it the same way.
export type Prepared<I> = { input: I; card: Card; run(org: ApprovedCall): Promise<string> }
type Change<I> = { input: z.ZodType<I>; writeCalls: number; prepare(ctx: ChangeContext, input: I): Promise<Prepared<I>> }

const WRITE_TIMEOUT_MS = 55_000
const SWITCH_STEPS = 'They start switched on while the plan has a free Crew Member slot for each. An admin can switch any of them off or on from the Crew Member menu on the phone or the desktop.'

const row = (label: string, value: string, long = false) => ({ label, value, long })

// Characters a reader cannot see, or that show the text around them in another order.
const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u2028-\u202E\u2800\uFFF9-\uFFFB]|\p{Default_Ignorable_Code_Point}/u
// The joiners an emoji or a script such as Persian needs.
const JOINERS = /(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D(?=\p{Extended_Pictographic})|(?<=[\p{Extended_Pictographic}\d#*])\uFE0F|(?<=[\p{L}\p{M}])(?<!\p{Script=Latin})[\u200C\u200D](?=\p{L})(?!\p{Script=Latin})/gu
const visible = (text: string) => !HIDDEN.test(text.replace(JOINERS, ''))
const HIDDEN_TEXT = 'has characters nobody can see. Write it again without them.'
const visibleLine = (text: string) => visible(text) && !/[\t\n]/.test(text) && /[\p{L}\p{N}\p{P}\p{S}]/u.test(text)
const oneLine = (max: number) => z.string().trim().min(1).max(max).refine(visibleLine, HIDDEN_TEXT)
// Nothing may sit below a page of blank lines, or far to the right of what is on screen.
const tidy = (text: string) => text.replace(/\r\n?/g, '\n').replace(/[^\S\n]{9,}/g, ' '.repeat(8)).replace(/\n(?:[^\S\n]*\n){2,}/g, '\n\n').trim()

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
        const [templates, boxes] = await Promise.all([coreTemplates(ctx.org), listBoxes(ctx.org, ctx.workspaceId)])
        const template = templates.find(entry => entry.id === input.templateId)
        if (!template) throw new ChiefRefusal('refused', 'That template is not in the Crew Cubed library.')
        const dept = installDept(boxes, input.deptId) as Box
        const names = template.coworkers.map(member => member.name)
        return {
            input,
            card: {
                title: `Add ${template.name} to ${dept.name}`,
                rows: [row('Core Crew', template.name), row('Dept.', dept.name), row('Crew Members', template.coworkers.map(member => (member.role ? `${member.name}: ${member.role}` : member.name)).join('\n') || 'None')],
                note: 'They start switched on while your plan has a free slot for each.',
            },
            async run(org) {
                const entry = await installOne(org, ctx.workspaceId, template.id, dept, WRITE_TIMEOUT_MS)
                if (entry.alreadyInstalled) return `${template.name} is already in this workspace. Nothing changed.`
                return `Added ${template.name} to the Dept. ${dept.name}${names.length ? `: ${names.join(', ')}` : ''}. ${SWITCH_STEPS}`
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

// Every field the hub would also take (tools, models, apps, a setup script) is left out: the input is refused if it has one.
const createMemberInput = z.strictObject({
    deptId: z.string().min(1).describe('The Dept. it goes to, from crew_list_depts.'),
    name: oneLine(60).describe('Its name.'),
    description: oneLine(200).describe('One line on what it does.'),
    instructions: z.string().max(20_000).transform(tidy).pipe(z.string().min(40).refine(visible, HIDDEN_TEXT)).describe('Its full instructions in markdown, written for this company: who it is, what it owns, how it works, what it never does. An admin reads them before it is made.'),
    confirmed,
})
type Cube = { id: string; name: string }
type MemberInput = z.infer<typeof createMemberInput> & { cube?: Cube | null }

const crewAnswer = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), space_id: z.string().nullish() })) })
const createdAnswer = z.looseObject({ name: z.string(), active: z.boolean() })
const createAccess = z.object({ settings: z.object({ features: z.looseObject({ createCoworkers: z.boolean().optional() }) }) })
const cubePictures = z.object({ images: z.array(z.object({ id: z.string(), name: z.string() })) })
const wearers = z.object({ agents: z.array(z.looseObject({ look: z.unknown() })) })
const wornPicture = z.looseObject({ image: z.looseObject({ id: z.string() }) })

// The cube picture a new Crew Member wears: its namesake's, else one nobody here wears yet, never Chief's. Our apps
// draw a cube for one without a picture; the hub's web page shows initials.
function cubePictureFor(name: string, library: unknown, crew: unknown): Cube | null {
    const pictures = cubePictures.safeParse(library)
    if (!pictures.success) return null
    const plain = (text: string) => text.trim().toLowerCase()
    const cubes = pictures.data.images.filter(image => plain(image.name) !== 'chief' && CUBE_NAMES.some(cube => plain(cube) === plain(image.name)))
    const namesake = cubes.find(image => plain(image.name) === plain(name))
    if (namesake) return namesake
    const worn = new Set(
        wearers.parse(crew).agents.flatMap(({ look }) => {
            const picture = wornPicture.safeParse(look)
            return picture.success ? [picture.data.image.id] : []
        }),
    )
    const free = cubes.filter(image => !worn.has(image.id))
    const pool = free.length ? free : cubes
    return pool[Math.floor(Math.random() * pool.length)] ?? null
}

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
        // A second Chief would be taken for the real one, by people and by our own lists.
        if (chiefIdOf([{ id: 'new', name, description }])) throw new ChiefRefusal('refused', 'There is one Chief in a workspace. Give the Crew Member another name and description.')
        const twin = crewAnswer.parse(crew).agents.find(agent => agent.space_id === dept.id && agent.name.trim().toLowerCase() === name.toLowerCase())
        if (twin) throw new ChiefRefusal('refused', `${dept.name} already has a Crew Member called ${twin.name}. Nothing changed.`)
        const cube = asked.cube === undefined ? cubePictureFor(name, library, crew) : asked.cube
        return {
            input: { deptId, name, description, instructions, cube },
            card: {
                title: `Add ${name} to ${dept.name}`,
                rows: [row('Name', name), row('Dept.', dept.name), row('What it does', description), ...(cube ? [row('Cube', cube.name)] : []), row('Instructions', instructions, true)],
                note: 'It starts switched on while your plan has a free slot, and can use the apps you shared with everyone.',
            },
            async run(org) {
                const made = createdAnswer.parse(await org('createCoworker', { params: { workspaceId: ctx.workspaceId }, body: { name, description, soul: instructions, spaceId: dept.id, ...(cube ? { imageId: cube.id } : {}) }, timeoutMs: WRITE_TIMEOUT_MS }))
                return `${made.name} is now in the Dept. ${dept.name}, ${made.active ? 'switched on' : 'switched off, because the plan has no free Crew Member slot'}.`
            },
        }
    },
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each change checks its own input
export const CHIEF_CHANGES: Record<string, Change<any>> = { createMember, installTemplate, createDept, renameDept }
export type ChangeKind = 'createMember' | 'installTemplate' | 'createDept' | 'renameDept'

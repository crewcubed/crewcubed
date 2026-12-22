// Chief's Crew Cubed tools (docs/crew-cubed/chief-powers.md, section 3), as functions of the workspace
// and the input. The MCP door (lib/mcp.ts) checks the token, the pause, the workspace and the limits first.
import { chiefIdOf, CUBE_NAMES, installCoreTemplateSchema, newDeptSchema, renameDeptSchema } from '@rerun/contracts'
import { z } from 'zod'

import { matchTrades } from '../chief/trades.js'
import { paceOf, PACE_TEXTS, type Pace } from '../chief/pace.js'
import { ChiefRefusal, refusalOf } from './chief-errors.js'
import { coreTemplates, createDeptNamed, installDept, installOne, listBoxes, renameDeptTo, type Box } from './depts.js'
import { ServiceError } from './errors.js'
import { HubBusy, HubFailed, HubNotFound, type ChiefCall } from './hub.js'
import type { ActiveWorkspace } from './identity.js'

export type ChiefContext = {
    org: ChiefCall
    workspaceId: number
    // The door's answer from activeWorkspace, read once per tool call.
    workspace: ActiveWorkspace
    // Takes hub calls from the chief key's budget before they are made; throws a `limited` refusal.
    reserve(hubCalls: number): Promise<void>
}

export type ToolAnswer = { text: string; data: unknown }

type ToolDef<I> = { name: string; description: string; input: z.ZodType<I>; writes: boolean; run(ctx: ChiefContext, input: I): Promise<ToolAnswer> }

const answer = (sentence: string, data: unknown): ToolAnswer => ({ text: `${sentence}\n${JSON.stringify(data)}`, data })

export const INSTALL_TIMEOUT_MS = 55_000
const DESCRIPTION_MAX = 200
// The hub switches new members on while the plan has a free Crew Member slot for each.
const SWITCH_STEPS = 'They start switched on while the plan has a free Crew Member slot for each. An admin can switch any of them off or on from the Crew Member menu on the phone or the desktop.'

// --- crew_list_templates ---------------------------------------------------------------------------------

const listTemplatesInput = z.object({ trade: z.string().trim().max(100).optional().describe("The person's own words for their trade or the worker they want, e.g. \"I run a barbershop\".") })

const listTemplates: ToolDef<z.infer<typeof listTemplatesInput>> = {
    name: 'crew_list_templates',
    description: 'List the Core Crew templates this workspace can add. With trade, only the Core Crews for that trade, with their Crew Members.',
    input: listTemplatesInput,
    writes: false,
    async run(ctx, { trade }) {
        await ctx.reserve(1)
        const templates = await coreTemplates(ctx.org)
        if (!trade) return answer(`${templates.length} Core Crew templates.`, { templates: templates.map(({ id, name }) => ({ id, name })) })
        const names = matchTrades(trade).map(match => match.templateName)
        const matches = names.flatMap(name => templates.filter(template => template.name === name))
        const shown = matches.map(({ id, name, description, coworkers }) => ({ id, name, description, crewMembers: coworkers }))
        return answer(shown.length ? `${shown.length} Core Crew for that trade, best first.` : 'No Core Crew for that trade. Offer the general Core Crew, or build from scratch and say so.', { templates: shown })
    },
}

// --- crew_install_template -------------------------------------------------------------------------------

// Jason, 2026-12-15 (P7): a Core Crew Chief adds stays switched on, like the phone's own Add to My Crew, but
// only after the person said yes to a confirm card naming the Core Crew and the Dept. `confirmed` is that yes.
const installInput = installCoreTemplateSchema.extend({
    deptId: z.string().min(1).describe('The Dept. to add it to, from crew_list_depts.'),
    confirmed: z.literal(true).describe('True only after the person said yes, with ask_user, to this Core Crew going into this Dept. switched on.'),
})

const installTemplate: ToolDef<z.infer<typeof installInput>> = {
    name: 'crew_install_template',
    description: 'Add one Core Crew template to one Dept. Its new Crew Members start switched on. First confirm the template and the Dept. with ask_user, then call with confirmed: true.',
    input: installInput,
    writes: true,
    async run(ctx, { templateId, deptId }) {
        await ctx.reserve(2)
        const template = (await coreTemplates(ctx.org)).find(entry => entry.id === templateId)
        if (!template) throw new ChiefRefusal('refused', 'That template is not in the Crew Cubed library.')
        const dept = installDept(await listBoxes(ctx.org, ctx.workspaceId), deptId) as Box
        await ctx.reserve(2)
        let entry
        try {
            entry = await installOne(ctx.org, ctx.workspaceId, templateId, dept, INSTALL_TIMEOUT_MS)
        } catch (err) {
            // A timeout, a lost connection or a hub 5xx may leave the install still going: say so, so Chief
            // looks before adding it again. Anything else made nothing.
            if (mayBeHalfDone(err)) throw new ChiefRefusal('installPending')
            throw refusalOf(err)
        }
        if (entry.alreadyInstalled) return answer(`${template.name} is already in this workspace. Nothing changed.`, { templateId, deptId: dept.id, added: [] })
        const names = template.coworkers.map(member => member.name)
        return answer(`Added ${template.name} to the Dept. ${dept.name}${names.length ? `: ${names.join(', ')}` : ''}. ${SWITCH_STEPS}`, { templateId, deptId: dept.id, added: entry.coworkerIds })
    },
}

function mayBeHalfDone(err: unknown): boolean {
    if (err instanceof HubFailed) return err.status >= 500
    return !(err instanceof ServiceError || err instanceof HubBusy || err instanceof HubNotFound || err instanceof ChiefRefusal)
}

// --- crew_list_depts, crew_create_dept, crew_rename_dept -------------------------------------------------

const listDepts: ToolDef<object> = {
    name: 'crew_list_depts',
    description: 'List the Depts. of this workspace with how many Crew Members each has.',
    input: z.object({}),
    writes: false,
    async run(ctx) {
        await ctx.reserve(1)
        const depts = (await listBoxes(ctx.org, ctx.workspaceId)).map(({ id, name, coworkerCount }) => ({ id, name, crewMembers: coworkerCount }))
        return answer(`${depts.length} Depts.`, { depts })
    },
}

const createDept: ToolDef<z.infer<typeof newDeptSchema>> = {
    name: 'crew_create_dept',
    description: 'Add a Dept. to this workspace. Confirm the name with ask_user first.',
    input: newDeptSchema,
    writes: true,
    async run(ctx, { name }) {
        await ctx.reserve(3)
        const made = await createDeptNamed(ctx.org, ctx.workspaceId, name)
        return answer(`Added the Dept. ${made.name}.`, { id: made.id, name: made.name })
    },
}

const renameInput = renameDeptSchema.extend({ deptId: z.string().min(1).describe('The Dept. to rename, from crew_list_depts.') })

const renameDept: ToolDef<z.infer<typeof renameInput>> = {
    name: 'crew_rename_dept',
    description: 'Rename a Dept. of this workspace. Confirm the new name with ask_user first.',
    input: renameInput,
    writes: true,
    async run(ctx, { deptId, name }) {
        await ctx.reserve(2)
        const renamed = await renameDeptTo(ctx.org, ctx.workspaceId, deptId, name)
        return answer(`The Dept. is now called ${renamed.name}.`, renamed)
    },
}

// --- crew_create_member ----------------------------------------------------------------------------------

// The hub lets a Crew Member build another one only in its own Dept., so this goes through our key. Every field
// the hub would also take (tools, models, apps, a setup script) is left out: the input is refused if it has one.
const createMemberInput = z.strictObject({
    deptId: z.string().min(1).describe('The Dept. it goes to, from crew_list_depts.'),
    name: z.string().trim().min(1).max(60).describe('Its name.'),
    description: z.string().trim().min(1).max(200).describe('One line on what it does.'),
    instructions: z.string().trim().min(40).max(20_000).describe('Its full instructions in markdown, written for this company: who it is, what it owns, how it works, what it never does.'),
    confirmed: z.literal(true).describe('True only after the person said yes, with ask_user, to this Crew Member, its job and its Dept.'),
})
const createdAnswer = z.looseObject({ name: z.string(), active: z.boolean() })
const createAccess = z.object({ settings: z.object({ features: z.looseObject({ createCoworkers: z.boolean().optional() }) }) })

const cubePictures = z.object({ images: z.array(z.object({ id: z.string(), name: z.string() })) })
const wearers = z.object({ agents: z.array(z.looseObject({ look: z.unknown() })) })
const wornPicture = z.looseObject({ image: z.looseObject({ id: z.string() }) })

// The cube picture a new Crew Member wears: its namesake's, else one nobody here wears yet, never Chief's. Our apps
// draw a cube for one without a picture; the hub's web page shows initials.
export function cubePictureFor(name: string, library: unknown, crew: unknown): string | undefined {
    const pictures = cubePictures.safeParse(library)
    if (!pictures.success) return undefined
    const plain = (text: string) => text.trim().toLowerCase()
    const cubes = pictures.data.images.filter(image => plain(image.name) !== 'chief' && CUBE_NAMES.some(cube => plain(cube) === plain(image.name)))
    const namesake = cubes.find(image => plain(image.name) === plain(name))
    if (namesake) return namesake.id
    const worn = new Set(
        wearers.parse(crew).agents.flatMap(({ look }) => {
            const picture = wornPicture.safeParse(look)
            return picture.success ? [picture.data.image.id] : []
        }),
    )
    const free = cubes.filter(image => !worn.has(image.id))
    const pool = free.length ? free : cubes
    return pool[Math.floor(Math.random() * pool.length)]?.id
}

const createMember: ToolDef<z.infer<typeof createMemberInput>> = {
    name: 'crew_create_member',
    description: 'Build one new Crew Member in any Dept. Use it only when no Core Crew fits. First confirm its name, its job and the Dept. with ask_user, then call with confirmed: true.',
    input: createMemberInput,
    writes: true,
    async run(ctx, { deptId, name, description, instructions }) {
        await ctx.reserve(4)
        const [boxes, raw, access, library] = await Promise.all([
            listBoxes(ctx.org, ctx.workspaceId),
            ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } }),
            ctx.org('getWorkspaceAccess', { params: { workspaceId: ctx.workspaceId } }),
            // A picture is no reason to refuse the Crew Member.
            ctx.org('listCoworkerImages').catch(() => null),
        ])
        if (createAccess.parse(access).settings.features.createCoworkers === false) throw new ChiefRefusal('refused', 'New Crew Members are switched off for this workspace.')
        const dept = boxes.find(box => box.id === deptId)
        if (!dept) throw new ChiefRefusal('refused', 'This Dept. no longer exists.')
        // A second Chief would be taken for the real one, by people and by our own lists.
        if (chiefIdOf([{ id: 'new', name, description }])) throw new ChiefRefusal('refused', 'There is one Chief in a workspace. Give the Crew Member another name and description.')
        const twin = crewAnswer.parse(raw).agents.find(agent => agent.space_id === dept.id && agent.name.trim().toLowerCase() === name.toLowerCase())
        if (twin) throw new ChiefRefusal('refused', `${dept.name} already has a Crew Member called ${twin.name}. Nothing changed.`)
        const imageId = cubePictureFor(name, library, raw)
        await ctx.reserve(1)
        let made
        try {
            made = createdAnswer.parse(await ctx.org('createCoworker', { params: { workspaceId: ctx.workspaceId }, body: { name, description, soul: instructions, spaceId: dept.id, ...(imageId ? { imageId } : {}) }, timeoutMs: INSTALL_TIMEOUT_MS }))
        } catch (err) {
            if (mayBeHalfDone(err)) throw new ChiefRefusal('createPending')
            throw refusalOf(err)
        }
        return answer(`${made.name} is now in the Dept. ${dept.name}, ${made.active ? 'switched on' : 'switched off, because the plan has no free Crew Member slot'}.`, { name: made.name, dept: dept.name, switchedOn: made.active })
    },
}

// --- crew_list_apps --------------------------------------------------------------------------------------

// Our key sees every Dept., the person asking may not: which apps there are and whether they work, never whose
// account it is, who holds it, or a name somebody typed.
// The Vault's own states, then those of the paid apps.
const APP_STATES = { active: 'working', needs_auth: 'needsSignIn', needs_config: 'needsKey', connected: 'working', connecting: 'needsSignIn', needs_reconnect: 'needsSignIn', paused: 'paused' } as const
const vaultApps = z.union([
    z.looseObject({ available: z.literal(true), entries: z.array(z.looseObject({ kind: z.string(), slug: z.string().optional(), status: z.string() })), paidAccounts: z.array(z.looseObject({ slug: z.string(), status: z.string() })) }),
    z.looseObject({ available: z.literal(false) }),
])

const listApps: ToolDef<object> = {
    name: 'crew_list_apps',
    description: 'The apps this workspace has and whether each works, needs a sign-in, needs a key or is paused. It never shows whose account it is or which Crew Members have it.',
    input: z.object({}),
    writes: false,
    async run(ctx) {
        await ctx.reserve(1)
        const vault = vaultApps.parse(await ctx.org('runWorkspaceTool', { params: { workspaceId: ctx.workspaceId, tool: 'list_vault' }, body: {} }))
        if (!vault.available) throw new ChiefRefusal('refused', 'This workspace keeps no shared apps yet: each Crew Member has its own.')
        const apps = new Map<string, { app: string; working: number; needsSignIn: number; needsKey: number; paused: number }>()
        const count = (slug: string, status: string) => {
            const row = apps.get(slug) ?? { app: slug, working: 0, needsSignIn: 0, needsKey: 0, paused: 0 }
            const state = APP_STATES[status as keyof typeof APP_STATES]
            if (!state) return
            row[state] += 1
            apps.set(slug, row)
        }
        for (const entry of vault.entries) if (entry.kind === 'service' && entry.slug) count(entry.slug, entry.status)
        for (const account of vault.paidAccounts) count(account.slug, account.status)
        const shown = [...apps.values()].sort((a, b) => a.app.localeCompare(b.app))
        return answer(shown.length ? `${shown.length} apps. The numbers are accounts.` : 'No apps yet.', { apps: shown })
    },
}

// --- crew_status -----------------------------------------------------------------------------------------

const statusInput = z.object({ topic: z.enum(['depts', 'crew', 'pace']).describe('depts: the Depts. and their size. crew: each Crew Member, its Dept. and what it is doing. pace: whether spend is on pace this month.') })

// listCoworkers answers the account tool's objects; only these fields ever leave this file.
const crewAnswer = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish(), status: z.string().nullish(), space_id: z.string().nullish() })) })
const RUN_STATES = ['idle', 'working', 'error', 'waiting_human', 'offline'] as const
const usageAnswer = z.object({ workspaces: z.array(z.object({ workspaceId: z.number(), leftMicros: z.number(), spentPerDayMicros: z.number() })) })
const accessAnswer = z.object({ settings: z.object({ features: z.looseObject({ usage: z.boolean().optional() }) }) })

const CHIEF = { name: 'Chief', dept: 'Crew HQ' }

const status: ToolDef<z.infer<typeof statusInput>> = {
    name: 'crew_status',
    description: 'How the workspace stands, without money figures or people: its Depts., its Crew Members and what they are doing, or whether spend is on pace this month.',
    input: statusInput,
    writes: false,
    async run(ctx, { topic }) {
        if (topic === 'depts') {
            await ctx.reserve(1)
            const depts = (await listBoxes(ctx.org, ctx.workspaceId)).map(({ name, coworkerCount }) => ({ name, crewMembers: coworkerCount, empty: coworkerCount === 0 }))
            return answer(`${depts.length} Depts., ${depts.filter(dept => dept.empty).length} empty.`, { depts })
        }
        if (topic === 'crew') {
            await ctx.reserve(2)
            const [boxes, raw] = await Promise.all([listBoxes(ctx.org, ctx.workspaceId), ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } })])
            const deptName = new Map(boxes.map(box => [box.id, box.name]))
            const crew = crewAnswer
                .parse(raw)
                .agents.map(agent => ({
                    name: agent.name,
                    dept: (agent.space_id && deptName.get(agent.space_id)) || null,
                    state: (RUN_STATES as readonly string[]).includes(agent.status ?? '') ? (agent.status as (typeof RUN_STATES)[number]) : 'offline',
                    description: (agent.description ?? '').slice(0, DESCRIPTION_MAX),
                }))
                .filter(member => !(member.name === CHIEF.name && member.dept === CHIEF.dept))
            return answer(`${crew.length} Crew Members. Whether one is switched on or off is not shown here.`, { crewMembers: crew })
        }
        await ctx.reserve(2)
        const [access, usage] = await Promise.all([ctx.org('getWorkspaceAccess', { params: { workspaceId: ctx.workspaceId } }), ctx.org('getUsage')])
        const own = usageAnswer.parse(usage).workspaces.find(entry => entry.workspaceId === ctx.workspaceId)
        const pace: Pace = paceOf({
            usageShown: accessAnswer.parse(access).settings.features.usage !== false,
            creditGiven: ctx.workspace.credit?.given ?? false,
            leftMicros: own?.leftMicros ?? ctx.workspace.credit?.leftMicros ?? 0,
            spentPerDayMicros: own?.spentPerDayMicros ?? 0,
        })
        return answer(PACE_TEXTS[pace], { pace })
    },
}

// --- the list and the call -------------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each tool checks its own input
export const CHIEF_TOOLS: readonly ToolDef<any>[] = [listTemplates, installTemplate, listDepts, createDept, renameDept, createMember, listApps, status]

export const CHIEF_TOOL_NAMES = CHIEF_TOOLS.map(tool => tool.name)
export const WRITING_TOOLS: ReadonlySet<string> = new Set(CHIEF_TOOLS.filter(tool => tool.writes).map(tool => tool.name))

// What tools/list shows: each input as JSON Schema, made from the same zod schema that checks it.
export function toolList(): { name: string; description: string; inputSchema: Record<string, unknown> }[] {
    return CHIEF_TOOLS.map(tool => {
        const { $schema: _, ...inputSchema } = z.toJSONSchema(tool.input, { io: 'input' }) as Record<string, unknown>
        return { name: tool.name, description: tool.description, inputSchema }
    })
}

export async function runTool(ctx: ChiefContext, name: string, args: unknown): Promise<ToolAnswer> {
    const tool = CHIEF_TOOLS.find(entry => entry.name === name)
    if (!tool) throw new ChiefRefusal('unknownTool')
    const input = tool.input.safeParse(args ?? {})
    if (!input.success) throw new ChiefRefusal('badInput', `The request is not valid: ${input.error.issues[0]?.path.join('.') || 'input'} ${input.error.issues[0]?.message ?? ''}`.trim())
    try {
        return await tool.run(ctx, input.data)
    } catch (err) {
        if (err instanceof ServiceError && err.code === 'badInput') throw new ChiefRefusal('badInput', err.message)
        throw refusalOf(err)
    }
}

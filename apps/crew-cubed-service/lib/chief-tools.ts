// Chief's six Crew Cubed tools (docs/crew-cubed/chief-powers.md, section 3), as functions of the workspace
// and the input. The MCP door (lib/mcp.ts) checks the token, the pause, the workspace and the limits first.
import { installCoreTemplateSchema, newDeptSchema, renameDeptSchema } from '@rerun/contracts'
import { z } from 'zod'

import { matchTrades } from '../chief/trades.js'
import { paceOf, PACE_TEXTS, type Pace } from '../chief/pace.js'
import { ChiefRefusal, refusalOf } from './chief-errors.js'
import { coreTemplates, createDeptNamed, installDept, installOne, listBoxes, renameDeptTo, type Box } from './depts.js'
import { ServiceError } from './errors.js'
import { HubBusy, HubFailed, HubNotFound, type ChiefCall } from './hub.js'
import type { ActiveWorkspace } from './identity.js'

export type InstallMarkers = {
    has(workspaceId: number, templateId: string): Promise<boolean>
    set(workspaceId: number, templateId: string): Promise<void>
    clear(workspaceId: number, templateId: string): Promise<void>
}

export type ChiefContext = {
    org: ChiefCall
    workspaceId: number
    // The door's answer from activeWorkspace, read once per tool call.
    workspace: ActiveWorkspace
    // switchOffCoworker with Chief's key: the only write to a Crew Member Chief can make.
    switchOff(coworkerId: string): Promise<void>
    markers: InstallMarkers
    // Takes hub calls from the chief key's budget before they are made; throws a `limited` refusal.
    reserve(hubCalls: number): Promise<void>
    sleep?(ms: number): Promise<void>
}

export type ToolAnswer = { text: string; data: unknown }

type ToolDef<I> = { name: string; description: string; input: z.ZodType<I>; writes: boolean; run(ctx: ChiefContext, input: I): Promise<ToolAnswer> }

const answer = (sentence: string, data: unknown): ToolAnswer => ({ text: `${sentence}\n${JSON.stringify(data)}`, data })

export const INSTALL_TIMEOUT_MS = 55_000
const SWITCH_OFF_TRIES = 3
const SWITCH_OFF_DELAYS_MS = [300, 1_000]
const DESCRIPTION_MAX = 200
const SWITCH_ON_STEPS = 'An admin switches each one on in the Crew Cubed desktop app: open the Crew Member, then Settings, then the Switched off switch.'

const wait = (ctx: ChiefContext, ms: number) => (ctx.sleep ?? (delay => new Promise(resolve => setTimeout(resolve, delay))))(ms)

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

const installInput = installCoreTemplateSchema.extend({ deptId: z.string().min(1).describe('The Dept. to add it to, from crew_list_depts.') })

const installTemplate: ToolDef<z.infer<typeof installInput>> = {
    name: 'crew_install_template',
    description: 'Add one Core Crew template to one Dept. Its new Crew Members are switched off; an admin switches them on. Confirm the template and the Dept. with ask_user first.',
    input: installInput,
    writes: true,
    async run(ctx, { templateId, deptId }) {
        await ctx.reserve(2)
        const template = (await coreTemplates(ctx.org)).find(entry => entry.id === templateId)
        if (!template) throw new ChiefRefusal('refused', 'That template is not in the Crew Cubed library.')
        const dept = installDept(await listBoxes(ctx.org, ctx.workspaceId), deptId) as Box
        // Every switch-off is paid for before the install starts, so no limit can stop one halfway.
        await ctx.reserve(2 + 3 * template.coworkers.length)

        // A marker left by an earlier call means Chief started this install and did not finish switching it
        // off (the hub kept going after a timeout): its members are Chief's to switch off now.
        const earlier = await ctx.markers.has(ctx.workspaceId, templateId)
        await ctx.markers.set(ctx.workspaceId, templateId)
        let entry
        try {
            entry = await installOne(ctx.org, ctx.workspaceId, templateId, dept, INSTALL_TIMEOUT_MS)
        } catch (err) {
            // A timeout, a lost connection or a hub 5xx may leave the install half done: keep the marker so
            // the next call switches its members off. Anything else made nothing: forget the marker, so a
            // later install from the app is never Chief's to switch off.
            if (mayBeHalfDone(err)) throw new ChiefRefusal('installPending')
            if (!earlier) await ctx.markers.clear(ctx.workspaceId, templateId)
            throw refusalOf(err)
        }
        if (entry.alreadyInstalled && !earlier) {
            await ctx.markers.clear(ctx.workspaceId, templateId)
            return answer(`${template.name} is already in this workspace. Nothing changed.`, { templateId, deptId: dept.id, added: [] })
        }

        const stillOn = await switchAllOff(ctx, entry.coworkerIds)
        if (stillOn.length === 0) await ctx.markers.clear(ctx.workspaceId, templateId)
        else console.warn(JSON.stringify({ chief: 'switchOffFailed', ws: ctx.workspaceId, templateId, count: stillOn.length }))
        const names = template.coworkers.map(member => member.name)
        const onNames = stillOn.length ? await namesOf(ctx, stillOn) : []
        const sentence = [
            `Added ${template.name} to the Dept. ${dept.name}${names.length ? `: ${names.join(', ')}` : ''}.`,
            stillOn.length === entry.coworkerIds.length ? '' : `They are switched off. ${SWITCH_ON_STEPS}`,
            stillOn.length ? `Still switched on: ${onNames.join(', ')}. An admin can switch them off in the Crew Cubed desktop app.` : '',
        ].filter(Boolean)
        return answer(sentence.join(' '), { templateId, deptId: dept.id, added: entry.coworkerIds, stillOn })
    },
}

function mayBeHalfDone(err: unknown): boolean {
    if (err instanceof HubFailed) return err.status >= 500
    return !(err instanceof ServiceError || err instanceof HubBusy || err instanceof HubNotFound || err instanceof ChiefRefusal)
}

async function switchAllOff(ctx: ChiefContext, ids: readonly string[]): Promise<string[]> {
    const results = await Promise.all(
        ids.map(async id => {
            for (let attempt = 0; attempt < SWITCH_OFF_TRIES; attempt++) {
                if (attempt > 0) await wait(ctx, SWITCH_OFF_DELAYS_MS[attempt - 1] ?? 1_000)
                try {
                    await ctx.switchOff(id)
                    return null
                } catch {
                    // Tried again below; the last failure leaves the id in the answer.
                }
            }
            return id
        }),
    )
    return results.filter((id): id is string => id !== null)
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

async function namesOf(ctx: ChiefContext, ids: readonly string[]): Promise<string[]> {
    try {
        const agents = crewAnswer.parse(await ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } })).agents
        return ids.map(id => agents.find(agent => agent.id === id)?.name ?? 'a new Crew Member')
    } catch {
        return ids.map(() => 'a new Crew Member')
    }
}

// --- the list and the call -------------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each tool checks its own input
export const CHIEF_TOOLS: readonly ToolDef<any>[] = [listTemplates, installTemplate, listDepts, createDept, renameDept, status]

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

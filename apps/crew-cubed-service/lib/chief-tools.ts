// Chief's Crew Cubed tools (docs/crew-cubed/chief-powers.md, section 3), as functions of the workspace
// and the input. The MCP door (lib/mcp.ts) checks the token, the pause, the workspace and the limits first.
import { LEAD_DEPTS, LEAD_NAMES, SETTINGS_SCREENS, wingWords, type LeadKind } from '@rerun/contracts'
import { z } from 'zod'

import { matchTrades } from '../chief/trades.js'
import { paceOf, PACE_TEXTS, type Pace } from '../chief/pace.js'
import { ChiefRefusal, refusalOf } from './chief-errors.js'
import { CHIEF_CHANGES, NEXT_CHANGES, type ChangeKind } from './chief-changes.js'
import { isCrewChange, modelsAnswer } from './chief-crew-changes.js'
import type { Outcome } from './chief-requests.js'
import { SCREEN_NAMES, stepsTo } from './chief-screens.js'
import { JOB_READS, lacksJobs, withJobs } from './core-jobs.js'
import { crewSkills, MOST_READ, notHereYet } from './chief-who-can.js'
import { coreTemplates, listBoxes, plainCoreCrew } from './depts.js'
import { ServiceError } from './errors.js'
import type { ChiefCall } from './hub.js'
import type { ActiveWorkspace } from './identity.js'

export type ChiefContext = {
    org: ChiefCall
    workspaceId: number
    // The door's answer from activeWorkspace, read once per tool call.
    workspace: ActiveWorkspace
    // Takes hub calls from the chief key's budget before they are made; throws a `limited` refusal.
    reserve(hubCalls: number): Promise<void>
    // Files a change for an admin and holds the call for the answer (lib/chief-requests.ts).
    ask(kind: ChangeKind, input: unknown): Promise<Outcome>
    outcomes(): Promise<Outcome[]>
    serviceOrigin: string
    // A Personal workspace, led by Butler (lib/workspace-kind.ts): its templates are the Home Crews.
    personal?: boolean
}

// Which of the newer tools a workspace has (CHIEF_CREW_ROLLOUT, CHIEF_NEXT_ROLLOUT).
export type Reach = { crew: boolean; next: boolean }

export type ToolAnswer = { text: string; data: unknown }

type ToolDef<I> = { name: string; description: string; input: z.ZodType<I>; writes: boolean; crew?: boolean; next?: boolean; run(ctx: ChiefContext, input: I): Promise<ToolAnswer> }

const answer = (sentence: string, data: unknown): ToolAnswer => ({ text: `${sentence}\n${JSON.stringify(data)}`, data })

const DESCRIPTION_MAX = 200

// --- crew_list_templates ---------------------------------------------------------------------------------

const listTemplatesInput = z.object({ trade: z.string().trim().max(100).optional().describe("The person's own words for their trade or the worker they want, e.g. \"I run a barbershop\".") })

const listTemplates: ToolDef<z.infer<typeof listTemplatesInput>> = {
    name: 'crew_list_templates',
    description: 'List the Core Crew templates this workspace can add. With trade, only the Core Crews for that trade, with their Crew Members and what each one does. `general` is the Core Crew for everybody else: a trade we have no crew for, or a personal life.',
    input: listTemplatesInput,
    writes: false,
    async run(ctx, { trade }) {
        await ctx.reserve(1)
        if (ctx.personal) return homeCrews(ctx, trade)
        const templates = await coreTemplates(ctx.org, ctx.workspaceId)
        const names = trade ? matchTrades(trade).map(match => match.templateName) : []
        const matches = names.flatMap(name => templates.filter(template => template.name === name))
        const general = matches.length ? undefined : plainCoreCrew(templates)
        const wanted = general ? [general] : matches
        const toRead = wanted.filter(lacksJobs).length
        if (toRead) await ctx.reserve(toRead * JOB_READS)
        const read = await Promise.all(wanted.map(template => withJobs(ctx.org, template).catch(() => template)))
        const shown = read.map(({ id, name, description, coworkers }) => ({ id, name, description, crewMembers: coworkers }))
        const jobs = shown.length ? ' Tell the person what each one does from its role here, in your own words and nothing more; one without a role you only name.' : ''
        if (matches.length) return answer(`${matches.length} Core Crew for that trade, best first.${jobs}`, { templates: shown })
        const list = trade ? [] : templates.map(({ id, name }) => ({ id, name }))
        return answer(`${trade ? 'No Core Crew for that trade. Offer the general Core Crew, or build from scratch and say so.' : `${templates.length} Core Crew templates.`}${jobs}`, { templates: list, ...(shown[0] ? { general: shown[0] } : {}) })
    },
}

// A Personal workspace: the Home Crews, and never a Core Crew by trade. A need is matched on the words of a template's own
// name ("Home Crew · Travel" for "help me plan a trip to travel more"); with none named, the plain Home Crew.
const HOME_PREFIX = /^home crew\s*·\s*/i
async function homeCrews(ctx: ChiefContext, need: string | undefined): Promise<ToolAnswer> {
    const templates = await coreTemplates(ctx.org, ctx.workspaceId, 'personal')
    const general = plainCoreCrew(templates)
    const said = (need ?? '').toLowerCase()
    const words = (template: { name: string }) => template.name.replace(HOME_PREFIX, '').toLowerCase().split(/[^a-z]+/).filter(word => word.length > 3)
    const named = said ? templates.filter(template => template !== general && words(template).some(word => new RegExp(`\\b${word}`).test(said))) : []
    const wanted = named.length ? named : general ? [general] : []
    const toRead = wanted.filter(lacksJobs).length
    if (toRead) await ctx.reserve(toRead * JOB_READS)
    const read = await Promise.all(wanted.map(template => withJobs(ctx.org, template).catch(() => template)))
    const shown = read.map(({ id, name, description, coworkers }) => ({ id, name, description, crewMembers: coworkers }))
    const jobs = shown.length ? ' Tell the person what each one does from its role here, in your own words and nothing more; one without a role you only name.' : ''
    if (named.length) return answer(`${named.length} Home Crew for that, best first.${jobs}`, { templates: shown })
    const list = templates.map(({ id, name, description }) => ({ id, name, description }))
    return answer(`${templates.length} Home Crew templates.${need ? ' None is named for that: offer the plain Home Crew, or build from scratch and say so.' : ''}${jobs}`, { templates: list, ...(shown[0] ? { general: shown[0] } : {}) })
}

// --- the changes an admin answers ------------------------------------------------------------------------

const change = (name: string, kind: ChangeKind, description: string): ToolDef<unknown> => ({
    name,
    description: `${description} An admin approves it on a card in the Crew Cubed app, so do not ask with ask_user first. The answer says whether it was made, declined or still waits.`,
    input: (CHIEF_CHANGES[kind] as (typeof CHIEF_CHANGES)[string]).input,
    writes: true,
    crew: kind === 'setUp' || isCrewChange(kind),
    next: NEXT_CHANGES.has(kind),
    async run(ctx, input) {
        const { state, title, text } = await ctx.ask(kind, input)
        return answer(text, { request: title, state })
    },
})

const requests: ToolDef<object> = {
    name: 'crew_requests',
    description: 'The changes you asked an admin for in the last two days, and what became of each. Read it before you say one is done, or ask again.',
    input: z.object({}),
    writes: false,
    async run(ctx) {
        const list = (await ctx.outcomes()).map(({ title, state, text }) => ({ request: title, state, outcome: text }))
        return answer(list.length ? `${list.length} requests, oldest first.` : 'No requests in the last two days.', { requests: list })
    },
}

// --- crew_list_depts -------------------------------------------------------------------------------------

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

// --- crew_who_can ----------------------------------------------------------------------------------------

const whoCanInput = z.object({ crewMembers: z.array(z.string().trim().min(1)).max(MOST_READ).optional().describe('Only these, by name. Leave it out to look at the whole crew.') })

const whoCan: ToolDef<z.infer<typeof whoCanInput>> = {
    name: 'crew_who_can',
    description: 'What each Crew Member here can do: its skills by name, with a line on each. Call it before you do a piece of work yourself or say it cannot be done, pick the one whose skill covers it, and hand the work over with call_agent. `notHere` lists who can be added when nobody here fits.',
    input: whoCanInput,
    writes: false,
    async run(ctx, { crewMembers }) {
        await ctx.reserve(3)
        const [boxes, raw, templates] = await Promise.all([listBoxes(ctx.org, ctx.workspaceId), ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } }), ctx.personal ? coreTemplates(ctx.org, ctx.workspaceId, 'personal') : []])
        const deptName = new Map(boxes.map(box => [box.id, box.name]))
        const all = crewAnswer.parse(raw).agents.map(agent => ({ id: agent.id, name: agent.name, for: (agent.description ?? '').slice(0, DESCRIPTION_MAX), dept: deptName.get(agent.space_id ?? '') ?? null, switchedOn: agent.status !== 'offline' }))
        const wanted = crewMembers?.map(name => name.toLowerCase())
        const crew = all.filter(member => !isLead(member) && (!wanted || wanted.includes(member.name.toLowerCase())))
        if (crew.length <= MOST_READ) await ctx.reserve(crew.length)
        const skills = await crewSkills(ctx.org, ctx.workspaceId, crew)
        const shown = crew.map(({ id: _, ...member }, at) => ({ ...member, skills: skills[at]!.skills }))
        const notHere = notHereYet(templates, new Set(all.map(member => member.name.trim().toLowerCase())))
        const add = ctx.personal ? ' With nobody here for it, offer the one in notHere who can.' : ' With nobody here for it, look with crew_list_templates.'
        return answer(`${shown.length} Crew Members and what each can do. Hand the work to the one whose skill covers it.${add}`, { crew: shown, ...(notHere.length ? { notHere } : {}) })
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

// --- crew_list_models ------------------------------------------------------------------------------------

const listModels: ToolDef<object> = {
    name: 'crew_list_models',
    description: 'The AI connections of this workspace, the models each has, and the model the workspace uses.',
    input: z.object({}),
    writes: false,
    crew: true,
    async run(ctx) {
        await ctx.reserve(1)
        const { connections, default: standard } = modelsAnswer.parse(await ctx.org('runWorkspaceTool', { params: { workspaceId: ctx.workspaceId, tool: 'list_ai_connections' }, body: {} }))
        // Never a connection's name: somebody's address may be in it.
        const shown = connections.map(({ id, provider, connected, models }) => ({ connectionId: id, provider, signedIn: connected, models }))
        return answer(shown.length ? `${shown.length} AI connections.` : 'No AI connection yet.', { connections: shown, workspaceUses: standard && { connectionId: standard.connectionId, model: standard.model } })
    },
}

// --- crew_status -----------------------------------------------------------------------------------------

const statusInput = z.object({ topic: z.enum(['depts', 'crew', 'pace']).describe('depts: the Depts. and their size. crew: each Crew Member, its Dept. and what it is doing. pace: whether spend is on pace this month.') })

// listCoworkers answers the account tool's objects; only these fields ever leave this file.
const crewAnswer = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish(), status: z.string().nullish(), space_id: z.string().nullish() })) })
const RUN_STATES = ['idle', 'working', 'error', 'waiting_human', 'offline'] as const
const usageAnswer = z.object({ workspaces: z.array(z.object({ workspaceId: z.number(), leftMicros: z.number(), spentPerDayMicros: z.number() })) })
const accessAnswer = z.object({ settings: z.object({ features: z.looseObject({ usage: z.boolean().optional() }) }) })

// The lead is never listed among the crew he reports on: Chief in Crew HQ, Butler in Home Base.
const isLead = (member: { name: string; dept: string | null }) => (Object.keys(LEAD_NAMES) as LeadKind[]).some(kind => member.name === LEAD_NAMES[kind] && member.dept === LEAD_DEPTS[kind])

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
                .filter(member => !isLead(member))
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

// --- crew_open_settings ----------------------------------------------------------------------------------

const openSettings: ToolDef<{ screen: (typeof SETTINGS_SCREENS)[number] }> = {
    name: 'crew_open_settings',
    description: `A link that opens one screen of Settings in the Crew Cubed desktop app: ${SETTINGS_SCREENS.map(screen => `${screen} (${SCREEN_NAMES[screen].what})`).join(', ')}. Give the person the link and the steps from the answer. It changes nothing.`,
    input: z.strictObject({ screen: z.enum(SETTINGS_SCREENS) }),
    writes: false,
    crew: true,
    async run(ctx, { screen }) {
        return answer('You opened nothing: the screen opens when the person clicks this link in the desktop app. Give them the link and the steps.', { link: `${ctx.serviceOrigin}/open/${screen}`, steps: stepsTo(screen) })
    },
}

// --- the list and the call -------------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each tool checks its own input
export const CHIEF_TOOLS: readonly ToolDef<any>[] = [
    listTemplates,
    change('crew_install_template', 'installTemplate', 'Ask to add one Core Crew template to one Dept. Its new Crew Members start switched on. Not for somebody who just signed up or wants a whole crew: propose it in the chat first, then use crew_set_up.'),
    listDepts,
    change('crew_create_dept', 'createDept', 'Ask to add a Dept. to this workspace.'),
    change('crew_rename_dept', 'renameDept', 'Ask to rename a Dept. of this workspace.'),
    change('crew_create_member', 'createMember', 'Ask to build one new Crew Member in any Dept. Use it only when no Core Crew fits.'),
    change('crew_set_up', 'setUp', 'Ask to set up a whole crew at once: new Depts., one Core Crew with each of its Crew Members in the Dept. of its work, and up to four Crew Members of their own. Use it when a business starts out. The admin reads everything on one card.'),
    change('crew_change_member', 'changeMember', 'Ask to change one Crew Member: its name, its description, its Dept., or switched on or off. One of these a call.'),
    change('crew_change_instructions', 'changeInstructions', 'Ask to add a rule or a section at the end of the instructions of a Crew Member.'),
    change('crew_lend_app', 'lendApp', 'Ask to lend a Crew Member an app this workspace has, or to take it back.'),
    change('crew_set_schedule', 'setSchedule', 'Ask to give a Crew Member a schedule, or to change, pause or resume one it has. At most one run a day.'),
    listModels,
    change('crew_choose_model', 'chooseModel', 'Ask to change the AI model of one Crew Member, or of the whole workspace.'),
    change('crew_answer_question', 'answerQuestion', 'Send the answer the person gave you to a Crew Member that waits on them with a question. They see the question and the answer on a card first.'),
    change('crew_answer_approval', 'answerApproval', 'A Crew Member waits for the approval of the person: bring that approval up on a card. They read exactly what it wants to do and approve it or say no there. You never see it.'),
    change('crew_stop_member', 'stopWork', 'Ask to stop what a Crew Member is working on right now.'),
    change('crew_archive_chats', 'archiveChats', 'Ask to archive the finished chats with a Crew Member that nobody used for a while. The person sees their titles on the card, you do not. They can be restored.'),
    change('crew_add_skill', 'addSkill', 'Ask to give a Crew Member a new skill: a procedure it follows whenever a task fits.'),
    change('crew_set_webhook', 'setWebhook', 'Ask to give a Crew Member a webhook trigger, so another service can start it, or to change, pause or resume one it has.'),
    change('crew_saved_key', 'savedKey', 'Ask to rename a saved key or login, or to lend a saved key to a Crew Member or take it back. You never see a value. A new key is asked for with request_secret.'),
    change('crew_delete_key', 'deleteKey', 'Ask to delete a saved key or login for good. It takes two cards.'),
    change('crew_delete_member', 'deleteMember', 'Ask to delete a Crew Member for good, with its chats, memory and files. It takes two cards. Switching it off keeps everything: offer that first.'),
    change('crew_delete_dept', 'deleteDept', 'Ask to delete an empty Dept. for good. It takes two cards.'),
    change('crew_invite', 'invite', 'Ask to invite a person to this workspace by email, as a member.'),
    requests,
    whoCan,
    listApps,
    status,
    openSettings,
]

export const CHIEF_TOOL_NAMES = CHIEF_TOOLS.map(tool => tool.name)
export const WRITING_TOOLS: ReadonlySet<string> = new Set(CHIEF_TOOLS.filter(tool => tool.writes).map(tool => tool.name))

// What tools/list shows: each input as JSON Schema, made from the same zod schema that checks it.
const reaches = (tool: ToolDef<unknown>, { crew, next }: Reach) => (crew || !tool.crew) && (next || !tool.next)

// The words of a home, for Butler: the tools are the same, and what they are called in a Personal workspace is not.
const HOME_WORDS: readonly [RegExp, string][] = [
    [/Core Crew/g, 'Home Crew'],
    [/when a business starts out/g, 'when a home starts out'],
    [/only those the business needs/g, 'only those the home needs'],
    [/their trade or the worker they want, e\.g\. \\"I run a barbershop\\"/g, 'what they want help with, e.g. \\"planning our trips\\"'],
    [/With trade, only the Home Crews for that trade, with their Crew Members and what each one does\. `general` is the Home Crew for everybody else: a trade we have no crew for, or a personal life\./g, 'With trade, only the Home Crews named for that need, with their Crew Members and what each one does. `general` is the plain Home Crew.'],
]

export function toolList(reach: Reach, personal = false): { name: string; description: string; inputSchema: Record<string, unknown> }[] {
    const list = CHIEF_TOOLS.filter(tool => reaches(tool, reach)).map(tool => {
        const { $schema: _, ...inputSchema } = z.toJSONSchema(tool.input, { io: 'input' }) as Record<string, unknown>
        return { name: tool.name, description: tool.description, inputSchema }
    })
    if (!personal) return list
    const home = JSON.parse(HOME_WORDS.reduce((text, [from, to]) => text.replace(from, to), JSON.stringify(list))) as typeof list
    // And a Dept. is a Wing there, in every description, the inputs' own included.
    const wings = (value: unknown): unknown => (typeof value === 'string' ? wingWords(value) : Array.isArray(value) ? value.map(wings) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, each]) => [key, wings(each)])) : value)
    return home.map(tool => ({ name: tool.name, description: wingWords(tool.description), inputSchema: wings(tool.inputSchema) as Record<string, unknown> }))
}

export async function runTool(ctx: ChiefContext, name: string, args: unknown, reach: Reach = { crew: true, next: true }): Promise<ToolAnswer> {
    const tool = CHIEF_TOOLS.find(entry => entry.name === name)
    if (!tool || !reaches(tool, reach)) throw new ChiefRefusal('unknownTool')
    const input = tool.input.safeParse(args ?? {})
    if (!input.success) throw new ChiefRefusal('badInput', `The request is not valid: ${input.error.issues[0]?.path.join('.') || 'input'} ${input.error.issues[0]?.message ?? ''}`.trim())
    try {
        return await tool.run(ctx, input.data)
    } catch (err) {
        if (err instanceof ServiceError && err.code === 'badInput') throw new ChiefRefusal('badInput', err.message)
        throw refusalOf(err)
    }
}

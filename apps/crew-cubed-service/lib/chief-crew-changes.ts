// The changes Chief may ask for on the crew (docs/crew-cubed/designs/chief-crew-manager.md). Each prepares a card with reads
// only; `run` writes after an admin's tap (lib/chief-requests.ts). One write a change, so a refusal means nothing changed.
import { chiefIdOf, engineSlug, workspaceFeaturesSchema, type ChiefRequest, type WorkspaceFeature } from '@rerun/contracts'
import { z } from 'zod'

import type { Change, ChangeContext } from './chief-changes.js'
import { ChiefRefusal } from './chief-errors.js'
import { isSwitchedOff } from './chief-members.js'
import { HIDDEN_TEXT, LONG, oneLine, row, tidy, visible } from './chief-text.js'
import { currentWords, instantOf, timezoneSchema, timingOf, whenSchema, wordsOf } from './chief-when.js'
import { listBoxes, type Box } from './depts.js'
import type { OrgCall } from './hub.js'

type Call = ChangeContext['org']
type Row = ChiefRequest['rows'][number]

export const memberId = z.string().min(1).max(64).describe('The Crew Member, by its id from team_status.')
export const refuse = (text: string) => new ChiefRefusal('refused', text)
export const longText = (max: number) => z.string().max(max).transform(tidy).pipe(z.string().min(1).refine(visible, HIDDEN_TEXT))

// --- what every change checks ----------------------------------------------------------------------------

// Our key may do what the workspace switched off for its people: a change they could not make themselves is refused here.
type Needs = { features?: readonly WorkspaceFeature[]; editsCrew?: boolean }
const access = z.object({ settings: z.object({ features: workspaceFeaturesSchema.partial() }) })
export async function allowed(ctx: ChangeContext, { features = [], editsCrew = false }: Needs): Promise<void> {
    const on = access.parse(await ctx.org('getWorkspaceAccess', { params: { workspaceId: ctx.workspaceId } })).settings.features
    if (features.some(feature => on[feature] === false) || (editsCrew && (on.coworkerConfig ?? 'edit') !== 'edit')) throw refuse('This is switched off for this workspace.')
}

export const crewAnswer = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish(), space_id: z.string().nullish(), created_at: z.string().nullish() })) })
type Member = z.infer<typeof crewAnswer>['agents'][number]
export type Target = { member: Member; crew: Member[]; boxes: Box[]; dept: string }

// The Crew Member a change is about, never Chief: by his link, and by what makes the apps take one for him.
export async function targetOf(ctx: ChangeContext, id: string): Promise<Target> {
    const [boxes, crew] = await Promise.all([listBoxes(ctx.org, ctx.workspaceId), ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } }).then(answer => crewAnswer.parse(answer).agents)])
    const oldestFirst = [...crew].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
    if (id === ctx.chiefId || id === chiefIdOf(oldestFirst, ctx.chiefId)) throw refuse('Chief is not changed this way. An admin changes him in the Crew Cubed app.')
    const member = crew.find(candidate => candidate.id === id)
    if (!member) throw refuse('That Crew Member no longer exists.')
    return { member, crew, boxes, dept: boxes.find(box => box.id === member.space_id)?.name ?? 'None' }
}

const named = z.looseObject({ slug: z.string(), name: z.string(), enabled: z.boolean().optional() })
// `unavailable` names the parts the workspace could not read: such a list is empty and says nothing.
const detailAnswer = z.looseObject({ soul: z.string().nullish(), model: z.string().nullish(), skills: z.array(named).optional(), schedules: z.array(named).optional(), triggers: z.array(named).optional(), unavailable: z.array(z.string()).optional() })
export type Detail = z.infer<typeof detailAnswer>

// Null: it is switched off, and the workspace reads nothing of one that is.
export async function optionalDetail(ctx: ChangeContext, id: string): Promise<Detail | null> {
    try {
        return detailAnswer.parse(await ctx.org('getCoworker', { params: { workspaceId: ctx.workspaceId, coworkerId: id } }))
    } catch (err) {
        if (isSwitchedOff(err)) return null
        throw err
    }
}

export async function detailWhenOn(ctx: ChangeContext, target: Target) {
    const detail = await optionalDetail(ctx, target.member.id)
    if (!detail) throw refuse(`${target.member.name} is switched off. Ask to switch it on first.`)
    return detail
}

export const who = ({ member, dept }: Target): Row[] => [row('Crew Member', member.name), row('Dept.', dept)]
export const readTool = (org: Call, workspaceId: number, tool: string, body: unknown = {}) => org('runWorkspaceTool', { params: { workspaceId, tool }, body })
export const writeTool = (org: OrgCall<'runWorkspaceTool'>, workspaceId: number, tool: string, body: unknown) => org('runWorkspaceTool', { params: { workspaceId, tool }, body, timeoutMs: 45_000 })

// --- its name, its line, its Dept., on or off ------------------------------------------------------------

const changeInput = z
    .strictObject({
        memberId,
        name: oneLine(60).optional().describe('A new name.'),
        description: oneLine(200).optional().describe('A new line on what it does.'),
        deptId: z.string().min(1).optional().describe('The Dept. to move it to, from crew_list_depts.'),
        on: z.boolean().optional().describe('true switches it on, false switches it off.'),
    })
    .refine(input => [input.name, input.description, input.deptId, input.on].filter(value => value !== undefined).length === 1, 'Send exactly one of name, description, deptId or on.')

const changeMember: Change<z.infer<typeof changeInput>> = {
    input: changeInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(4)
        const target = await targetOf(ctx, input.memberId)
        const { member, crew, boxes, dept } = target
        const write = (body: Record<string, unknown>, said: string) => async (org: OrgCall<'updateCoworker'>) => {
            await org('updateCoworker', { params: { workspaceId: ctx.workspaceId, coworkerId: member.id }, body, timeoutMs: 45_000 })
            return said
        }
        const taken = (name: string, deptId: string | null | undefined) => crew.some(other => other.id !== member.id && other.space_id === deptId && other.name.trim().toLowerCase() === name.trim().toLowerCase())

        if (input.on !== undefined) {
            const isOn = (await optionalDetail(ctx, member.id)) !== null
            if (isOn === input.on) throw refuse(`${member.name} is already switched ${isOn ? 'on' : 'off'}. Nothing changed.`)
            const word = (on: boolean) => (on ? 'Switched on' : 'Switched off')
            return {
                input,
                card: {
                    title: `Switch ${member.name} ${input.on ? 'on' : 'off'}`,
                    rows: [...who(target), row('Now', word(isOn)), row('After', word(input.on))],
                    note: input.on ? 'It needs a free Crew Member slot on your plan.' : 'It stops what it is doing, and its schedules pause until it is switched on again. Nothing is deleted.',
                },
                run: write({ active: input.on }, `${member.name} is switched ${input.on ? 'on' : 'off'}.`),
            }
        }
        if (input.deptId !== undefined) {
            const to = boxes.find(box => box.id === input.deptId)
            if (!to) throw refuse('This Dept. no longer exists.')
            if (to.id === member.space_id) throw refuse(`${member.name} is already in ${to.name}. Nothing changed.`)
            if (taken(member.name, to.id)) throw refuse(`${to.name} already has a Crew Member called ${member.name}.`)
            await detailWhenOn(ctx, target)
            return {
                input,
                card: { title: `Move ${member.name} to ${to.name}`, rows: [row('Crew Member', member.name), row('Dept. now', dept), row('New Dept.', to.name)], note: 'Who can reach it follows the new Dept.' },
                run: write({ spaceId: to.id }, `${member.name} is now in the Dept. ${to.name}.`),
            }
        }
        await allowed(ctx, { editsCrew: true })
        await detailWhenOn(ctx, target)
        const name = input.name ?? member.name
        const description = input.description ?? member.description ?? ''
        // A second Chief would be taken for the real one, by people and by our own lists.
        if (chiefIdOf([{ id: 'new', name, description }])) throw refuse('There is one Chief in a workspace. Give the Crew Member another name and description.')
        if (input.name !== undefined) {
            if (name === member.name) throw refuse('It has this name already. Nothing changed.')
            if (taken(name, member.space_id)) throw refuse(`${dept} already has a Crew Member called ${name}.`)
            return {
                input,
                card: { title: `Rename ${member.name} to ${name}`, rows: [row('Dept.', dept), row('Name now', member.name), row('New name', name)], note: 'Its @mention can change with its name.' },
                run: write({ name }, `${member.name} is now called ${name}.`),
            }
        }
        if (description === member.description) throw refuse('It has this description already. Nothing changed.')
        return {
            input,
            card: { title: `Change what ${member.name} says it does`, rows: [...who(target), row('Now', member.description || 'Nothing'), row('After', description)], note: 'Its instructions stay as they are.' },
            run: write({ description }, `The description of ${member.name} is changed.`),
        }
    },
}

// --- its instructions ------------------------------------------------------------------------------------

const SOUL_MAX = 60_000
const instructionsInput = z.strictObject({ memberId, add: longText(8_000).describe('What to add at the end of its instructions, in markdown: a rule or a section, written to the Crew Member.') })

const changeInstructions: Change<z.infer<typeof instructionsInput>> = {
    input: instructionsInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(4)
        const target = await targetOf(ctx, input.memberId)
        await allowed(ctx, { editsCrew: true })
        const now = (await detailWhenOn(ctx, target)).soul?.trimEnd() ?? ''
        const soul = now ? `${now}\n\n${input.add}` : input.add
        if (soul.length > SOUL_MAX) throw refuse('Its instructions are full. An admin shortens them in the Crew Cubed desktop app first.')
        return {
            input,
            card: { title: `Add to the instructions of ${target.member.name}`, rows: [...who(target), row('Added at the end', input.add, true)], note: 'What its instructions say now stays as it is.' },
            async run(org) {
                await org('updateCoworker', { params: { workspaceId: ctx.workspaceId, coworkerId: target.member.id }, body: { soul }, timeoutMs: 45_000 })
                return `The instructions of ${target.member.name} have the new part.`
            },
        }
    },
}

// --- an app the workspace has ----------------------------------------------------------------------------

const lendInput = z.strictObject({
    memberId,
    app: z.string().trim().toLowerCase().min(1).max(80).describe('The app, as crew_list_apps names it.'),
    lend: z.boolean().describe('true lends it, false takes it back.'),
    account: z.number().int().min(1).max(50).optional().describe('Which account of the app, from 1. Leave it out first: when only one fits, it is taken.'),
})
type LendInput = z.infer<typeof lendInput> & { entryId?: string }

const holders = z.array(z.looseObject({ id: z.string(), name: z.string().optional() }))
export const vaultAnswer = z.union([
    z.looseObject({
        available: z.literal(true),
        entries: z.array(z.looseObject({ id: z.string(), kind: z.string(), name: z.string(), slug: z.string().optional(), account: z.string().optional(), status: z.string(), sharedWithAll: z.boolean(), coworkers: holders, hiddenCoworkers: z.number().optional() })),
        paidAccounts: z.array(z.looseObject({ id: z.string(), slug: z.string(), name: z.string(), account: z.string().optional(), status: z.string(), coworkers: holders })),
    }),
    z.looseObject({ available: z.literal(false) }),
])
const appName = (slug: string) => slug.replace(/[-_]+/g, ' ').replace(/\b\p{L}/gu, letter => letter.toUpperCase())

const lendApp: Change<LendInput> = {
    input: lendInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(4)
        const [target, vault] = await Promise.all([targetOf(ctx, input.memberId), readTool(ctx.org, ctx.workspaceId, 'list_vault').then(answer => vaultAnswer.parse(answer)), allowed(ctx, { features: ['vault'] })])
        if (!vault.available) throw refuse('This workspace keeps no shared apps yet: each Crew Member has its own.')
        // Apps only: never a secret, and never a server somebody added by its address, which our own link to Chief is.
        const accounts = [
            ...vault.entries.filter(entry => entry.kind === 'service' && entry.slug === input.app).map(entry => ({ ...entry, works: entry.status === 'active' })),
            ...vault.paidAccounts.filter(entry => entry.slug === input.app).map(entry => ({ ...entry, sharedWithAll: false, works: entry.status === 'connected' })),
        ].sort((a, b) => a.id.localeCompare(b.id))
        const app = appName(input.app)
        if (!accounts.length) throw refuse(`This workspace has no ${app} yet. Somebody connects it first.`)
        const has = (account: (typeof accounts)[number]) => account.coworkers.some(holder => holder.id === target.member.id)
        const fitting = accounts.filter(account => (input.lend ? account.works && !account.sharedWithAll && !has(account) : has(account)))
        const settledId = input.entryId ?? (input.account === undefined && fitting.length === 1 ? fitting[0]?.id : undefined)
        if (settledId === undefined && accounts.length > 1 && input.account === undefined) throw refuse(`There are ${accounts.length} accounts of ${app}. Send account, from 1 to ${accounts.length}: the card names it for the admin.`)
        const entry = settledId === undefined ? accounts[(input.account ?? 1) - 1] : accounts.find(candidate => candidate.id === settledId)
        if (!entry) throw refuse(settledId === undefined ? `There is no account ${input.account} of ${app}: there are ${accounts.length}.` : 'That account is no longer in this workspace.')
        if (entry.sharedWithAll) throw refuse(`Every Crew Member has this account of ${app}. An admin changes that in the Crew Cubed desktop app.`)
        const { name } = target.member
        if (has(entry) === input.lend) throw refuse(input.lend ? `${name} has it already. Nothing changed.` : `${name} does not have it. Nothing changed.`)
        const lent = input.lend ? `${name} can use ${app} now.` : `${name} no longer has ${app}.`
        if (input.lend && !entry.works) throw refuse(`This account of ${app} does not work right now. Somebody signs in to it again first.`)
        return {
            input: { ...input, entryId: entry.id },
            card: {
                title: input.lend ? `Lend ${app} to ${name}` : `Take ${app} back from ${name}`,
                rows: [...who(target), row('App', app), row('Account', entry.account && entry.account !== entry.name ? `${entry.name} (${entry.account})` : entry.name), row('After', input.lend ? 'It can use this account' : 'It can no longer use this account')],
                note: input.lend ? `${name} can read and act in this account, within its instructions.` : 'The account stays connected for the others.',
            },
            async run(org) {
                await writeTool(org, ctx.workspaceId, input.lend ? 'attach_vault_entry' : 'detach_vault_entry', { entryId: entry.id, agentId: target.member.id })
                return lent
            },
            async landed() {
                const after = vaultAnswer.parse(await readTool(ctx.org, ctx.workspaceId, 'list_vault'))
                const kept = after.available && [...after.entries, ...after.paidAccounts].find(candidate => candidate.id === entry.id)
                return Boolean(kept) && (kept as { coworkers: { id: string }[] }).coworkers.some(holder => holder.id === target.member.id) === input.lend ? lent : null
            },
        }
    },
}

// --- its schedules ---------------------------------------------------------------------------------------

const scheduleInput = z
    .strictObject({
        memberId,
        slug: z.string().min(1).max(120).optional().describe('The schedule to change, by its slug from team_list_schedules. Leave it out for a new one.'),
        name: oneLine(80).optional().describe('Its name.'),
        instructions: longText(8_000).optional().describe('What the Crew Member does on each run, written to it.'),
        when: whenSchema.optional(),
        timezone: timezoneSchema.optional().describe('The time zone of `when`, such as America/New_York.'),
        on: z.boolean().optional().describe('false pauses it, true runs it again.'),
    })
    .refine(input => (input.when === undefined) === (input.timezone === undefined), 'Send when and timezone together.')
    .refine(input => input.slug !== undefined || (input.name && input.instructions && input.when), 'A new schedule needs name, instructions, when and timezone.')
    .refine(input => [input.name, input.instructions, input.when, input.on].some(value => value !== undefined), 'Say what to change.')

const schedulesAnswer = z.object({ schedules: z.array(z.looseObject({ slug: z.string(), name: z.string(), enabled: z.boolean(), cron: z.string().nullish(), runAt: z.string().nullish(), timezone: z.string().nullish(), everyWeeks: z.number().nullish(), lastRunAt: z.string().nullish(), kind: z.string().optional() })) })

const setSchedule: Change<z.infer<typeof scheduleInput>> = {
    input: scheduleInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(5)
        const target = await targetOf(ctx, input.memberId)
        await allowed(ctx, { features: ['routines'] })
        await detailWhenOn(ctx, target)
        const { schedules } = schedulesAnswer.parse(await readTool(ctx.org, ctx.workspaceId, 'list_schedules', { agentId: target.member.id }))
        const { slug, name, instructions, when, timezone, on } = input
        const { name: memberName } = target.member
        const current = schedules.find(schedule => schedule.slug === slug)
        const words = when && timezone ? wordsOf(when, timezone) : null
        const timing = when && timezone ? timingOf(when, timezone) : null
        if (when && 'date' in when) {
            const at = instantOf(when.date, when.time, timezone as string)
            if (!at) throw refuse('The clocks skip that time on that day. Take another hour.')
            if (at.getTime() <= Date.now()) throw refuse('That date and time are already past.')
        }
        const state = (enabled: boolean) => (enabled ? 'On' : 'Paused')

        if (slug === undefined) {
            // The workspace files a schedule under its name: a new one with a name in use would replace the old.
            if (schedules.some(schedule => schedule.slug === engineSlug(name as string) || schedule.name.trim().toLowerCase() === name?.toLowerCase())) throw refuse(`${memberName} already has a schedule called ${name}. Change that one with its slug, or take another name.`)
        } else {
            if (!current) throw refuse(`${memberName} no longer has this schedule.`)
            if (current.kind === 'script') throw refuse('This schedule runs a command. An admin changes it in the Crew Cubed desktop app.')
            // The workspace keeps the old timing beside the new one when the sort changes.
            if (timing && 'runAt' in timing !== Boolean(current.runAt)) throw refuse('A schedule that repeats cannot become one that runs once, or the other way round. Ask for a new one, and pause this one.')
            // The workspace never runs a single one twice, whatever its new date.
            if (current.runAt && current.lastRunAt && (timing || on)) throw refuse('This schedule ran already, and it runs once only. Ask for a new one.')
        }
        return {
            input,
            card: {
                title: current ? `Change a schedule of ${memberName}` : `Give ${memberName} a schedule`,
                rows: [
                    ...who(target),
                    ...(current ? [row(name === undefined ? 'Schedule' : 'Name now', current.name)] : []),
                    ...(name === undefined ? [] : [row(current ? 'New name' : 'Schedule', name)]),
                    ...(words === null ? [] : [...(current ? [row('Runs now', currentWords(current))] : []), row(current ? 'Will run' : 'Runs', words)]),
                    ...(current && on !== undefined ? [row('Now', state(current.enabled)), row('After', state(on))] : [row('State', state(on ?? current?.enabled ?? true))]),
                    ...(instructions === undefined ? [] : [row(current ? 'New instructions' : 'Instructions', instructions, true)]),
                ],
                // The workspace counts from the last run, so a missed time is made up for at once.
                note: `Each run uses some of your AI credit or plan.${current && !current.runAt && (timing || on) ? ' If its time has passed since it last ran, it also runs once right after you approve.' : ''}`,
            },
            async run(org) {
                await writeTool(org, ctx.workspaceId, 'upsert_schedule', {
                    agentId: target.member.id,
                    ...(slug === undefined ? {} : { slug }),
                    ...(name === undefined ? {} : { name }),
                    ...(instructions === undefined ? {} : { body: instructions }),
                    // Every week, whatever it was: the card says no other pace.
                    ...(timing ? { ...timing, timezone, ...('cron' in timing ? { everyWeeks: 1 } : {}) } : {}),
                    ...(slug === undefined || on !== undefined ? { enabled: on ?? true } : {}),
                })
                return `The schedule ${name ?? current?.name} of ${memberName} is ${current ? 'changed' : 'set'}.`
            },
        }
    },
}

// --- its AI model ----------------------------------------------------------------------------------------

const modelInput = z.strictObject({
    memberId: memberId.optional().describe('The Crew Member. Leave it out for the model of the whole workspace.'),
    connectionId: z.string().min(1).max(200).describe('The AI connection, from crew_list_models.'),
    model: z.string().min(1).max(200).describe('One of its models, spelled as crew_list_models gives it.'),
})

export const modelsAnswer = z.object({
    default: z.looseObject({ connectionId: z.string().nullish(), model: z.string().nullish() }).nullable(),
    connections: z.array(z.looseObject({ id: z.string(), name: z.string(), provider: z.string(), models: z.array(z.string()), connected: z.boolean() })),
})

const chooseModel: Change<z.infer<typeof modelInput>> = {
    input: modelInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(5)
        const target = input.memberId === undefined ? null : await targetOf(ctx, input.memberId)
        await allowed(ctx, { features: ['modelPicker'] })
        const { connections, default: standard } = modelsAnswer.parse(await readTool(ctx.org, ctx.workspaceId, 'list_ai_connections'))
        const connection = connections.find(candidate => candidate.id === input.connectionId)
        if (!connection?.connected) throw refuse('That AI connection is not signed in. An admin sees them in AI Providers.')
        if (!connection.models.includes(input.model)) throw refuse('That AI connection does not have this model. Pick one from crew_list_models.')
        const now = target ? (await detailWhenOn(ctx, target)).model : standard?.model
        if (!target && standard?.connectionId === connection.id && now === input.model) throw refuse('The workspace uses this model already. Nothing changed.')
        const body = { connectionId: connection.id, model: input.model }
        return {
            input,
            card: {
                title: target ? `Change the AI model of ${target.member.name}` : 'Change the AI model of the workspace',
                rows: [...(target ? who(target) : [row('For', `${ctx.personal ? 'Butler' : 'Chief'} and every Crew Member without a model of its own`)]), row('Model now', now ?? 'None'), row('New model', input.model), row('Runs on', connection.name === connection.provider ? connection.name : `${connection.name} (${connection.provider})`)],
                note: 'Another model can use more or less credit, and answer differently.',
            },
            async run(org) {
                if (target) await org('updateCoworker', { params: { workspaceId: ctx.workspaceId, coworkerId: target.member.id }, body, timeoutMs: 45_000 })
                else await writeTool(org, ctx.workspaceId, 'set_default_model', body)
                return `${target?.member.name ?? 'The workspace'} now runs on ${input.model}.`
            },
        }
    },
}

// --- in the admin's own name -----------------------------------------------------------------------------

const answerInput = z.strictObject({ memberId, answer: longText(2_000).describe('The answer the person gave you, in their words.') })

// The question is not on this card: Chief's key never reads a private chat. The admin it waits on sees it beside the
// answer, read with their own session (lib/chief-questions.ts).
const answerQuestion: Change<z.infer<typeof answerInput>> = {
    input: answerInput,
    writeCalls: 0,
    async prepare(ctx, input) {
        await ctx.reserve(2)
        const target = await targetOf(ctx, input.memberId)
        return {
            input,
            card: { title: `Answer ${target.member.name}`, rows: [...who(target), row('Your answer', input.answer, input.answer.length > LONG)], note: 'It is sent as you, and the Crew Member goes on with its work.' },
            async run(_org, person) {
                if (person.shown?.kind !== 'question') throw refuse('No question waits any more.')
                await person.reply(person.shown, input.answer)
                return `Your answer went to ${target.member.name}.`
            },
        }
    },
}

// Plain characters only: a letter that looks like another one would hide where the invitation goes.
const inviteInput = z.strictObject({ email: z.string().trim().toLowerCase().max(200).regex(/^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/, 'must be an email address').describe('The address the person gave you.') })

const invite: Change<z.infer<typeof inviteInput>> = {
    input: inviteInput,
    writeCalls: 0,
    async prepare(ctx, input) {
        await ctx.reserve(1)
        await allowed(ctx, { features: ['inviteMembers'] })
        return {
            input,
            card: {
                title: 'Invite somebody to this workspace',
                rows: [row('Email', input.email), row('Domain', input.email.slice(input.email.indexOf('@') + 1)), row('Joins as', 'Member')],
                note: 'They get an email with a link. As a member they can talk to the whole crew and see the Brain and the shared files.',
            },
            async run(_org, person) {
                await person.invite(input.email)
                return 'The invitation is on its way.'
            },
        }
    },
}

export const CREW_CHANGES = { changeMember, changeInstructions, lendApp, setSchedule, chooseModel, answerQuestion, invite }
export type CrewChangeKind = keyof typeof CREW_CHANGES
export const isCrewChange = (kind: string): kind is CrewChangeKind => Object.hasOwn(CREW_CHANGES, kind)

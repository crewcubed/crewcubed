// The newest changes Chief may ask for (docs/crew-cubed/designs/chief-seven-gaps.md): a waiting approval, a stop, old chats,
// a skill, saved keys and logins, a webhook trigger, and the deletes, which an admin approves twice.
import { engineSlug, VAULT_ENTRY_NAME_MAX } from '@rerun/contracts'
import { z } from 'zod'

import type { Change } from './chief-changes.js'
import { allowed, crewAnswer, detailWhenOn, longText, memberId, optionalDetail, readTool, refuse, targetOf, vaultAnswer, who, writeTool, type Detail } from './chief-crew-changes.js'
import { clearlyRefused, PartlyMade } from './chief-partly.js'
import { oneLine, readRow, row, shownText } from './chief-text.js'
import { listBoxes } from './depts.js'

const WRITE_TIMEOUT_MS = 45_000

// --- in the admin's own name: what waits on them, and their old chats -----------------------------------

const approvalInput = z.strictObject({ memberId })

// What it asks to do is not on this card: Chief's key never reads a private chat (lib/chief-questions.ts adds it, for the
// admin it waits on alone). Decline tells the Crew Member no.
const answerApproval: Change<z.infer<typeof approvalInput>> = {
    input: approvalInput,
    writeCalls: 0,
    async prepare(ctx, input) {
        await ctx.reserve(2)
        const target = await targetOf(ctx, input.memberId)
        const { name } = target.member
        return {
            input,
            card: { title: `${name} asks for your OK`, rows: who(target), note: `Approve lets ${name} do exactly this. Decline tells it no. Close the card to leave it waiting in its chat.` },
            async run(_org, person) {
                if (person.shown?.kind !== 'approval') throw refuse('No approval waits any more.')
                await person.decide(person.shown, true)
                return `${name} has the OK it asked for and goes on.`
            },
            async declined(person) {
                if (person.shown?.kind !== 'approval') throw refuse('No approval waits any more.')
                await person.decide(person.shown, false)
                return `${name} was told no.`
            },
        }
    },
}

const archiveInput = z.strictObject({ memberId, olderThanDays: z.number().int().min(7).max(365).describe('Only chats nobody used for this many days. 30 unless the person says otherwise.') })
export type ArchiveInput = z.infer<typeof archiveInput>

const archiveChats: Change<ArchiveInput> = {
    input: archiveInput,
    writeCalls: 0,
    async prepare(ctx, input) {
        await ctx.reserve(2)
        const target = await targetOf(ctx, input.memberId)
        const { name } = target.member
        return {
            input,
            card: { title: `Archive old chats with ${name}`, rows: [...who(target), row('Not used for', `${input.olderThanDays} days or more`)], note: 'They leave the chat lists of everyone who shares them. Nothing is deleted, and you can restore any of them.' },
            async run(_org, person) {
                if (person.shown?.kind !== 'chats') throw refuse('There are no such old chats any more.')
                const { archived, left, unclear } = await person.archive(input, person.shown.chats)
                if (!archived && left) throw new PartlyMade('Your workspace did not archive them. Try again in a minute.', true)
                if (!archived) return 'They were used or archived since, so nothing changed.'
                const said = `${archived} old ${archived === 1 ? 'chat' : 'chats'} with ${name} ${archived === 1 ? 'is' : 'are'} archived.`
                if (left) throw new PartlyMade(`${said} ${left} ${unclear ? 'gave no clear answer' : 'could not be'}. Ask again for those.`, unclear)
                return said
            },
        }
    },
}

// --- what it is doing now --------------------------------------------------------------------------------

// What one approval may take of the calls all workspaces share.
const RUNS_MAX = 20
const cancelAnswer = z.looseObject({ cancelled: z.boolean().optional() })
const teamAnswer = z.looseObject({ agents: z.array(z.looseObject({ id: z.string(), running: z.array(z.looseObject({ runId: z.string() })) })) })

const stopWork: Change<z.infer<typeof approvalInput>> = {
    input: approvalInput,
    writeCalls: 0,
    async prepare(ctx, input) {
        await ctx.reserve(3)
        const [target, team] = await Promise.all([targetOf(ctx, input.memberId), readTool(ctx.org, ctx.workspaceId, 'get_team_status', { agentId: input.memberId }).then(answer => teamAnswer.parse(answer))])
        const { name } = target.member
        const all = team.agents.find(agent => agent.id === target.member.id)?.running ?? []
        const runs = all.slice(0, RUNS_MAX)
        if (!runs.length) throw refuse(`${name} is not working right now. There is nothing to stop.`)
        return {
            input,
            card: { title: `Stop ${name}`, rows: [...who(target), row('Stops', 'Everything it is working on now, for anybody')], note: 'What it did so far stays done, and work it handed to others goes on. It stays switched on, with its schedules.' },
            async run(org) {
                await ctx.reserve(runs.length)
                const answers = await Promise.allSettled(runs.map(({ runId }) => writeTool(org, ctx.workspaceId, 'cancel_run', { agentId: target.member.id, runId })))
                const failed = answers.filter(answer => answer.status === 'rejected')
                if (failed.length === answers.length) throw (failed[0] as PromiseRejectedResult).reason
                if (failed.length || all.length > runs.length) throw new PartlyMade(`${name} stopped part of its work. Look at what it is doing before you ask again.`, failed.some(({ reason }) => !clearlyRefused(reason)))
                if (answers.every(answer => answer.status === 'fulfilled' && cancelAnswer.safeParse(answer.value).data?.cancelled === false)) return `${name} had finished already. There was nothing to stop.`
                return `${name} was told to stop and stops at its next step.`
            },
        }
    },
}

// --- a skill of its own ----------------------------------------------------------------------------------

const skillInput = z.strictObject({
    memberId,
    name: oneLine(80).refine(name => engineSlug(name).length > 0, 'needs letters or numbers').describe('A short name for the skill.'),
    whenToUse: oneLine(500).describe('When the Crew Member should reach for it.'),
    // The workspace reads a head between --- lines as settings of the skill.
    instructions: longText(20_000).refine(text => !text.startsWith('---'), 'must not start with ---').describe('The procedure, in markdown, written to the Crew Member.'),
})

const known = (detail: Detail, part: 'skills' | 'schedules' | 'triggers') => {
    const list = detail[part]
    if (!list || detail.unavailable?.includes(part)) throw refuse('Your workspace did not say what it has already. Try again in a minute.')
    return list
}
const sameName = (entry: { slug: string; name: string }, name: string) => entry.slug === engineSlug(name) || entry.name.trim().toLowerCase() === name.toLowerCase()

const addSkill: Change<z.infer<typeof skillInput>> = {
    input: skillInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(4)
        const target = await targetOf(ctx, input.memberId)
        await allowed(ctx, { editsCrew: true })
        const { name: memberName } = target.member
        // A skill is filed under its name: a second one with it would replace the first.
        if (known(await detailWhenOn(ctx, target), 'skills').some(skill => sameName(skill, input.name))) throw refuse(`${memberName} already has a skill called ${input.name}. Take another name, or an admin changes that one in the Crew Cubed desktop app.`)
        return {
            input,
            card: { title: `Give ${memberName} a skill`, rows: [...who(target), row('Skill', input.name), row('Used when', input.whenToUse, true), row('What it says', input.instructions, true)], note: `${memberName} follows it whenever a task fits. The skills it has stay as they are.` },
            async run(org) {
                await writeTool(org, ctx.workspaceId, 'upsert_skill', { agentId: target.member.id, name: input.name, description: input.whenToUse, body: input.instructions })
                return `${memberName} has the skill ${input.name}.`
            },
        }
    },
}

// --- a webhook trigger -----------------------------------------------------------------------------------

const webhookInput = z
    .strictObject({
        memberId,
        name: oneLine(80).refine(name => engineSlug(name).length > 0, 'needs letters or numbers').describe('Its name. One the Crew Member has already is changed.'),
        instructions: longText(8_000).optional().describe('What the Crew Member does each time the address is called, written to it. Needed for a new one.'),
        on: z.boolean().optional().describe('false pauses it, true runs it again.'),
    })
    .refine(input => input.instructions !== undefined || input.on !== undefined, 'Send instructions or on.')

const WHERE_ADDRESS = 'An admin copies its private address in the Crew Cubed desktop app: open the Crew Member, then Routines, then this webhook, and copy the Webhook URL. You never see that address.'

const setWebhook: Change<z.infer<typeof webhookInput>> = {
    input: webhookInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(4)
        const target = await targetOf(ctx, input.memberId)
        await allowed(ctx, { features: ['routines'], editsCrew: true })
        const { name: memberName } = target.member
        const current = known(await detailWhenOn(ctx, target), 'triggers').find(trigger => sameName(trigger, input.name))
        if (!current && input.instructions === undefined) throw refuse(`${memberName} has no webhook trigger called ${input.name}. A new one needs instructions.`)
        if (current && input.instructions === undefined && current.enabled === input.on) throw refuse(`It is ${input.on ? 'on' : 'paused'} already. Nothing changed.`)
        const state = (on = true) => (on ? 'On' : 'Paused')
        return {
            input,
            card: {
                title: current ? `Change a webhook trigger of ${memberName}` : `Give ${memberName} a webhook trigger`,
                rows: [
                    ...who(target),
                    readRow('Webhook Trigger', current?.name ?? input.name),
                    ...(current && input.on !== undefined ? [row('Now', state(current.enabled)), row('After', state(input.on))] : [row('State', state(input.on ?? current?.enabled))]),
                    ...(input.instructions === undefined ? [] : [row(current ? 'New instructions' : 'Instructions', input.instructions, true)]),
                ],
                note: `Another service starts ${memberName} by calling a private address. Whoever has that address can start it, so share it with that service only. Each run uses some of your AI credit or plan.`,
            },
            async run(org) {
                // The answer holds the private address: it goes nowhere.
                await writeTool(org, ctx.workspaceId, 'upsert_trigger', { agentId: target.member.id, ...(current ? { slug: current.slug } : { name: input.name }), ...(input.instructions === undefined ? {} : { body: input.instructions }), ...(current && input.on === undefined ? {} : { enabled: input.on ?? true }) })
                return `The webhook trigger ${current?.name ?? input.name} of ${memberName} is ${current ? 'changed' : 'set'}.${current ? '' : ` ${WHERE_ADDRESS}`}`
            },
        }
    },
}

// --- saved keys and logins -------------------------------------------------------------------------------

// The workspace takes 60 characters for an app login and more for a key: the shorter one fits both.
const APP_NAME_MAX = 60
const entryName = oneLine(VAULT_ENTRY_NAME_MAX).describe('The saved key or login, by the exact name the person gave you.')
const KINDS = { service: 'App login', secret: 'Key' } as const
type Entry = Extract<z.infer<typeof vaultAnswer>, { available: true }>['entries'][number]

// Only app logins and keys: a server added by its address is never touched, which our own link to Chief is.
async function savedEntry(ctx: Parameters<typeof readTool>[0], workspaceId: number, wanted: { name: string; entryId?: string }): Promise<{ entry: Entry; all: Entry[] }> {
    const vault = vaultAnswer.parse(await readTool(ctx, workspaceId, 'list_vault'))
    if (!vault.available) throw refuse('This workspace keeps no saved keys and logins yet: each Crew Member has its own.')
    const all = vault.entries.filter(entry => Object.hasOwn(KINDS, entry.kind))
    const name = wanted.name.toLowerCase()
    const named = wanted.entryId === undefined ? all.filter(entry => entry.name.trim().toLowerCase() === name) : all.filter(entry => entry.id === wanted.entryId)
    if (named.length > 1) throw refuse('Several saved keys or logins have this name. An admin tells them apart in Vault & Apps in the Crew Cubed desktop app.')
    const [entry] = named
    if (!entry) throw refuse('There is no saved key or login by this name. Ask the person for the exact name, as Vault & Apps shows it.')
    return { entry, all }
}

const aboutEntry = (entry: Entry) => [readRow('Name', entry.name), row('Kind', KINDS[entry.kind as keyof typeof KINDS]), ...(entry.account && entry.account !== entry.name ? [readRow('Account', entry.account)] : [])]
const holdersOf = (entry: Entry) => (entry.sharedWithAll ? 'Every Crew Member' : [...entry.coworkers.map(holder => holder.name ?? 'A Crew Member').sort(), ...(entry.hiddenCoworkers ? [`${entry.hiddenCoworkers} more`] : [])].join(', ') || 'Nobody')

const keyInput = z
    .strictObject({
        name: entryName,
        newName: oneLine(APP_NAME_MAX).optional().describe('A new name for it.'),
        lendTo: memberId.optional().describe('Lend this key to a Crew Member, by its id. For an app use crew_lend_app.'),
        takeBackFrom: memberId.optional().describe('Take this key back from a Crew Member, by its id.'),
    })
    .refine(input => [input.newName, input.lendTo, input.takeBackFrom].filter(value => value !== undefined).length === 1, 'Send exactly one of newName, lendTo or takeBackFrom.')

const savedKey: Change<z.infer<typeof keyInput> & { entryId?: string }> = {
    input: keyInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(4)
        await allowed(ctx, { features: ['vault'] })
        const { entry, all } = await savedEntry(ctx.org, ctx.workspaceId, input)
        const settled = { ...input, entryId: entry.id }
        if (input.newName !== undefined) {
            const { newName } = input
            if (newName === entry.name) throw refuse('It has this name already. Nothing changed.')
            if (all.some(other => other.id !== entry.id && other.name.trim().toLowerCase() === newName.toLowerCase())) throw refuse('Another saved key or login has this name. Take another one.')
            return {
                input: settled,
                card: { title: 'Rename a saved key or login', rows: [...aboutEntry(entry), row('New name', newName)], note: 'Who has it, and its value, stay as they are.' },
                async run(org) {
                    await writeTool(org, ctx.workspaceId, 'rename_vault_entry', { entryId: entry.id, name: newName })
                    return `It is now called ${newName}.`
                },
            }
        }
        const lend = input.lendTo !== undefined
        const target = await targetOf(ctx, (input.lendTo ?? input.takeBackFrom) as string)
        const { name } = target.member
        if (entry.kind !== 'secret') throw refuse('That is the login of an app. Use crew_lend_app for it.')
        // Who has a key is on the card only: a refusal here would tell Chief.
        const has = entry.coworkers.some(holder => holder.id === target.member.id)
        const now = entry.sharedWithAll ? 'Every Crew Member has it' : has ? 'It has this key' : 'It does not have this key'
        return {
            input: settled,
            card: {
                title: lend ? `Lend a key to ${name}` : `Take a key back from ${name}`,
                rows: [...who(target), ...aboutEntry(entry), row('Now', now), row('After', entry.sharedWithAll || has === lend ? 'Nothing changes' : lend ? 'It can use this key' : 'It can no longer use this key')],
                note: lend ? `${name} can read this key and act with it, within its instructions. Its value never shows here or in a chat with Chief.` : 'The key stays saved for the others. If you want its old value to stop working, change it at the service it belongs to.',
            },
            async run(org) {
                if (entry.sharedWithAll || has === lend) return 'It was so already, so nothing changed. An admin sees who has it in Vault & Apps.'
                await writeTool(org, ctx.workspaceId, lend ? 'attach_vault_entry' : 'detach_vault_entry', { entryId: entry.id, agentId: target.member.id })
                return lend ? `${name} can use the key ${entry.name} now.` : `${name} no longer has the key ${entry.name}.`
            },
        }
    },
}

// --- for good, on two cards ------------------------------------------------------------------------------

const LAST_CARD = 'This is the second and last card. It cannot be undone.'

const deleteKeyInput = z.strictObject({ name: entryName })
const deleteKey: Change<z.infer<typeof deleteKeyInput> & { entryId?: string }> = {
    input: deleteKeyInput,
    writeCalls: 0,
    async prepare(ctx, input) {
        await ctx.reserve(2)
        await allowed(ctx, { features: ['vault'] })
        const { entry } = await savedEntry(ctx.org, ctx.workspaceId, input)
        return {
            input: { ...input, entryId: entry.id },
            card: { title: 'Delete a saved key or login', rows: [...aboutEntry(entry), readRow('Who loses it', holdersOf(entry))], note: 'What is saved is erased, and whoever has it can no longer use it. A second card asks once more.' },
            again: { title: 'Really delete this saved key or login?', note: LAST_CARD },
            async run(_org, person) {
                await person.deleteSaved(entry.id)
                return `The saved ${entry.kind === 'secret' ? 'key' : 'login'} ${entry.name} is deleted.`
            },
        }
    },
}

const names = (list: { name: string }[] | undefined) => (list?.length ? list.map(({ name }) => shownText(name, 'One without a readable name')).sort().join(', ') : 'None')

const deleteMember: Change<z.infer<typeof approvalInput>> = {
    input: approvalInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(4)
        const target = await targetOf(ctx, input.memberId)
        await allowed(ctx, { editsCrew: true })
        const { member } = target
        const detail = await optionalDetail(ctx, member.id)
        for (const part of ['skills', 'schedules', 'triggers'] as const) if (detail) known(detail, part)
        return {
            input,
            card: {
                title: `Delete ${member.name}`,
                rows: [
                    ...who(target),
                    readRow('What it does', member.description || 'Nothing said'),
                    row('Lost for good', 'Its instructions, its memory, its files and every chat with it, for everybody'),
                    ...(detail ? [readRow('Its skills', names(detail.skills)), readRow('Its schedules', names(detail.schedules)), readRow('Its webhook triggers', names(detail.triggers))] : [row('Also', 'It is switched off. Its skills, schedules and webhook triggers go too')]),
                ],
                note: 'To keep all of this, decline and ask Chief to switch it off instead. A second card asks once more.',
            },
            again: { title: `Really delete ${member.name}?`, note: LAST_CARD },
            async run(_org, person) {
                await person.deleteMember(member.id)
                // The workspace answers yes also when its last step failed.
                const crew = await ctx.org('listCoworkers', { params: { workspaceId: ctx.workspaceId } }).then(answer => crewAnswer.parse(answer).agents, () => null)
                if (!crew || crew.some(({ id }) => id === member.id)) throw new PartlyMade(`${member.name} may not be deleted. Look at the crew before you ask again.`, true)
                return `${member.name} is deleted.`
            },
        }
    },
}

const deleteDeptInput = z.strictObject({ deptId: z.string().min(1).max(64).describe('The Dept. to delete, from crew_list_depts. It must be empty.') })
const deleteDept: Change<z.infer<typeof deleteDeptInput>> = {
    input: deleteDeptInput,
    writeCalls: 1,
    async prepare(ctx, input) {
        await ctx.reserve(1)
        const boxes = await listBoxes(ctx.org, ctx.workspaceId)
        const dept = boxes.find(box => box.id === input.deptId)
        if (!dept) throw refuse('This Dept. no longer exists.')
        if (dept.coworkerCount > 0) throw refuse(`${dept.name} still has Crew Members. Move or delete them first.`)
        if (boxes.length === 1) throw refuse('It is the only Dept. of this workspace, so it stays.')
        return {
            input,
            card: { title: `Delete the Dept. ${dept.name}`, rows: [row('Dept.', dept.name), row('Crew Members', 'None'), row('Lost for good', `The ${ctx.personal ? 'Wing' : 'Dept.'}, with who was let in to it`)], note: 'A second card asks once more.' },
            again: { title: `Really delete the Dept. ${dept.name}?`, note: LAST_CARD },
            async run(org) {
                await org('deleteBox', { params: { workspaceId: ctx.workspaceId, boxId: dept.id }, query: { confirm: 'true' }, timeoutMs: WRITE_TIMEOUT_MS })
                return `The Dept. ${dept.name} is deleted.`
            },
        }
    },
}

export const NEWEST_CHANGES = { answerApproval, archiveChats, stopWork, addSkill, setWebhook, savedKey, deleteKey, deleteMember, deleteDept }
export type NewestChangeKind = keyof typeof NEWEST_CHANGES

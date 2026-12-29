// [CREW-CUBED] A new customer's workspace, made by the service (docs/crew-cubed/designs/sign-up.md): Stripe's signed event starts
// it, the hub's `workspace.ready` finishes it, and the 15-minute sweep picks up whatever was missed. No AI takes part.
// Every step can run again: a row in Upstash says what is done, and Stripe's Checkout id names the workspace, so a
// repeated event never makes a second one.
import { createHash, randomUUID } from 'node:crypto'

import { BUTLER_DESCRIPTION, CHIEF_DESCRIPTION, LEAD_DEPTS, LEAD_NAMES, leadOf, type LeadKind } from '@rerun/contracts'
import { z } from 'zod'

import { BUTLER_RULES_BLOCK_TEXT } from '../chief/butler-rules.generated.js'
import { RULES_BLOCK_TEXT } from '../chief/rules-block.generated.js'
import { payOwed } from './credits.js'
import { HubFailed, type OrgCall, type SignUpOperation } from './hub.js'
import { closedOf, endedAlready } from './plan-end.js'
import { giveReadyMonths, type PlanCreditDeps } from './plan-credits.js'
import { startAnswers, type StartAnswers } from './signup-answers.js'
import { welcomeEmail, type SendMail } from './signup-email.js'
import type { PlanCheckout } from './stripe.js'
import { tellJason } from './upgrade-care.js'
import { noteWorkspace, SECOND_ENDING, type WorkspaceKind } from './workspace-kind.js'

export type SignUpDeps = PlanCreditDeps & {
    signUpOrg: OrgCall<SignUpOperation>
    // Chief's own tools and the App Guide, at once instead of at their next sweep.
    prepareChief: (workspaceId: number) => Promise<void>
    sendMail: SendMail | null
    wait: (ms: number) => Promise<void>
    // Whether this payer gets Work and Personal as two workspaces (docs/crew-cubed/crew-home-plan.md). No: one workspace, Chief, and
    // home in a Dept.
    personalWorkspaces: (email: string | null) => boolean
}

type Row = {
    name: string
    greetingName: string
    email: string
    line: string | null
    // From the start page. Without them (an old link) Chief asks.
    use?: StartAnswers['use']
    home?: string
    since: number
    workspaceId?: number
    greeted?: boolean
    invited?: boolean
    // The Personal workspace of somebody who asked for both: made after the Work one, the customer let in to each.
    second?: Part
    // This address bought a workspace before: allowed, and Jason hears of it in case it was a mistake.
    again?: boolean
    // Theirs from a plan that ended, closed but kept (lib/plan-end.ts).
    closedBefore?: number[]
    // When Jason last heard of it, and whether that was a refusal: he is reminded each day it stays open.
    told?: { at: number; refused: boolean }
}

const ROWS = 'upgrades:v1:signups'
// sha256 of each customer's address, and the Checkout of their latest workspace.
const EMAILS = 'upgrades:v1:signup-emails'
const doneKey = (id: string) => `upgrades:v1:signup-done:${id}`
const lockKey = (id: string) => `upgrades:v1:signup-lock:${id}`
const DONE_KEPT_SECONDS = 90 * 24 * 60 * 60
// Longer than the function may run (vercel.json).
const LOCK_SECONDS = 310
export const TROUBLE_AFTER_MS = 30 * 60 * 1000
const REMIND_AFTER_MS = 24 * 60 * 60 * 1000
const TRIES = 3

export const CHIEF_DEPT = LEAD_DEPTS.chief
// What the lead of each kind of workspace is made with. Butler's picture is the library's "Butler", when it has one.
const LEADS: Readonly<Record<WorkspaceKind, { kind: LeadKind; soul: string; description: string }>> = {
    work: { kind: 'chief', soul: RULES_BLOCK_TEXT, description: CHIEF_DESCRIPTION },
    personal: { kind: 'butler', soul: BUTLER_RULES_BLOCK_TEXT, description: BUTLER_DESCRIPTION },
}
const HOME_DEPT_MAX = 45
const CHECK_IN = {
    name: 'Daily check-in',
    cron: '0 9 * * 1-5',
    body: 'Daily check-in. Follow "The daily check-in" in your instructions: read only, one subject at most, notify a person only when something is worth their time, otherwise end in one line.',
    description: 'Chief looks over the team once a weekday and speaks only when something needs a person.',
}

const emailHash = (email: string) => createHash('sha256').update(email.trim().toLowerCase()).digest('hex')
const sameName = (a: string | null, b: string) => (a ?? '').trim().toLowerCase() === b.trim().toLowerCase()
export const oneLine = (text: string, max: number) => text.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, max).trim()

const workspaceView = z.looseObject({ id: z.number(), setup: z.looseObject({ status: z.string() }).nullish() })
const created = z.object({ workspace: z.looseObject({ id: z.number(), externalId: z.string().nullable() }) })
const workspacePage = z.object({ data: z.array(z.looseObject({ externalId: z.string().nullable() })) })
const crewList = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish() })) })
const deptList = z.object({ boxes: z.array(z.looseObject({ id: z.string(), name: z.string() })) })
const imageList = z.object({ images: z.array(z.looseObject({ id: z.string(), name: z.string().nullish() })) })

async function readRow(deps: SignUpDeps, id: string): Promise<Row | null> {
    const raw = await deps.kv(['HGET', ROWS, id])
    return typeof raw === 'string' ? (JSON.parse(raw) as Row) : null
}
// Still being set up: nothing else is made for its Checkout meanwhile.
export const signUpOpen = async (deps: SignUpDeps, id: string): Promise<boolean> => (await readRow(deps, id)) !== null
const saveRow = (deps: SignUpDeps, id: string, row: Row) => deps.kv(['HSET', ROWS, id, JSON.stringify(row)])

async function allRows(deps: SignUpDeps): Promise<{ id: string; row: Row }[]> {
    const flat = await deps.kv(['HGETALL', ROWS])
    if (!Array.isArray(flat)) return []
    return flat.flatMap((value, index) => (index % 2 ? [{ id: String(flat[index - 1]), row: JSON.parse(String(value)) as Row }] : []))
}

// Written down before Stripe gets its answer, so a sign-up is never lost. True when there is one to set up.
export async function noteSignUp(deps: SignUpDeps, checkoutId: string, now = Date.now()): Promise<boolean> {
    if (await deps.kv(['GET', doneKey(checkoutId)])) return false
    if (await readRow(deps, checkoutId)) return true
    // Read again from Stripe: only what it answers is used.
    const checkout: PlanCheckout = await deps.stripe.checkoutOf(checkoutId)
    // A 100% code pays nothing and is a sign-up all the same.
    const paid = checkout.payment_status === 'paid' || checkout.payment_status === 'no_payment_required'
    if (checkout.payment_link !== deps.planLink || checkout.mode !== 'subscription' || checkout.status !== 'complete' || !paid) return false
    // Made before the service made them (the HQ Chief's): an old event sent again starts nothing.
    // A hub that cannot be asked must not cost us the sign-up: it is saved all the same.
    const there = await deps.signUpOrg('listWorkspaces', { query: { externalId: checkoutId } }).then(answer => workspacePage.parse(answer).data, () => [])
    if (there.some(workspace => workspace.externalId === checkoutId)) return false
    const buyer = checkout.customer_details
    const answers = startAnswers(checkout.client_reference_id)
    // The form on Stripe's own page asked these until the start page did.
    const line = checkout.custom_fields?.find(field => field.key === 'lineofbusiness')
    const business = oneLine(answers ? answers.business : (buyer?.business_name ?? ''), 60)
    const home = oneLine(answers?.home ?? '', HOME_DEPT_MAX)
    const person = oneLine(buyer?.individual_name || buyer?.name || '', 60)
    const use = answers?.use ?? (business ? 'business' : undefined)
    const row: Row = {
        name: business || home || person || 'My Crew',
        greetingName: firstNameOf(checkout) || business || home || person || 'there',
        email: (buyer?.email ?? '').trim().toLowerCase(),
        line: oneLine(answers ? answers.line : (line?.dropdown?.value ?? line?.text?.value ?? ''), 80) || null,
        ...(use ? { use } : {}),
        ...(home ? { home } : {}),
        since: now,
    }
    await deps.kv(['HSETNX', ROWS, checkoutId, JSON.stringify(row)])
    return true
}

// The buyer's first name, '' when Stripe gives none. On the old form, before the start page, the buyer's `name` could be the business.
export function firstNameOf(checkout: PlanCheckout): string {
    const buyer = checkout.customer_details
    return oneLine(buyer?.individual_name || (startAnswers(checkout.client_reference_id) ? buyer?.name : '') || '', 60).split(' ')[0] ?? ''
}

async function createWorkspace(deps: SignUpDeps, externalId: string, name: string, kind: WorkspaceKind): Promise<number> {
    const lead = LEADS[kind]
    const [leadName, dept] = [LEAD_NAMES[lead.kind], LEAD_DEPTS[lead.kind]]
    // The lead works without his picture, so a library that cannot be read holds nothing up.
    const images = await deps.signUpOrg('listCoworkerImages').then(answer => imageList.parse(answer).images, () => [])
    const imageId = images.find(image => image.name === leadName)?.id
    const answer = created.parse(
        await deps.signUpOrg('createWorkspace', {
            // No `credits`: the plan's own come with its invoice (lib/plan-credits.ts). No members: the customer comes last.
            body: {
                name,
                locale: 'en',
                externalId,
                boxes: [{ name: dept }],
                coworkers: [{ name: leadName, box: dept, soul: lead.soul, description: lead.description, ...(imageId ? { imageId } : {}) }],
            },
            timeoutMs: 60_000,
        }),
    )
    if (answer.workspace.externalId !== externalId) throw new Error('The workspace does not carry its Checkout id')
    return answer.workspace.id
}

// The hub makes the lead itself; what its setup left out is made here.
async function leadIdOf(deps: SignUpDeps, workspaceId: number, kind: WorkspaceKind): Promise<string> {
    const lead = LEADS[kind]
    const [leadName, deptName] = [LEAD_NAMES[lead.kind], LEAD_DEPTS[lead.kind]]
    const params = { workspaceId }
    const find = async () => leadOf(crewList.parse(await deps.signUpOrg('listCoworkers', { params })).agents)?.id ?? null
    const there = await find()
    if (there) return there
    const dept = async () => deptList.parse(await deps.signUpOrg('listBoxes', { params })).boxes.find(box => sameName(box.name, deptName))?.id
    let spaceId = await dept()
    if (!spaceId) {
        await deps.signUpOrg('createBoxes', { params, body: { names: [deptName] }, timeoutMs: 60_000 })
        spaceId = await dept()
    }
    if (!spaceId) throw new Error(`${deptName} was not made`)
    await deps.signUpOrg('createCoworker', { params, body: { name: leadName, soul: lead.soul, description: lead.description, spaceId }, timeoutMs: 60_000 })
    const made = await find()
    if (!made) throw new Error(`${leadName} was not made`)
    return made
}

async function checkIn(deps: SignUpDeps, workspaceId: number, agentId: string, kind: WorkspaceKind): Promise<void> {
    const tool = (name: string, body: unknown) => deps.signUpOrg('runWorkspaceTool', { params: { workspaceId, tool: name }, body })
    if (JSON.stringify(await tool('list_schedules', { agentId })).includes(CHECK_IN.name)) return
    // No time zone: the task takes the workspace's own.
    await tool('upsert_schedule', { agentId, ...CHECK_IN, description: CHECK_IN.description.replace('Chief', LEAD_NAMES[LEADS[kind].kind]) })
}

// Work and home in one workspace, while each has no workspace of its own: home gets a Dept.
async function homeDept(deps: SignUpDeps, workspaceId: number, row: Row): Promise<void> {
    const { home } = row
    if (deps.personalWorkspaces(row.email) || row.use !== 'both' || !home) return
    const params = { workspaceId }
    const { boxes } = deptList.parse(await deps.signUpOrg('listBoxes', { params }))
    if (boxes.some(box => sameName(box.name, home))) return
    // Its own words for a refusal could carry the name, and these reach the logs.
    await deps.signUpOrg('createBoxes', { params, body: { names: [home] }, timeoutMs: 60_000 }).catch((err: unknown) => {
        throw new Error(err instanceof HubFailed ? `refused with ${err.status}` : 'no answer')
    })
}

// A row saved before the start page has a trade and no use.
const useOf = (row: Row) => row.use ?? (row.line ? 'business' : undefined)

// Which workspace a sign-up starts with, and whether a Personal one follows it.
const firstKind = (deps: SignUpDeps, row: Row): WorkspaceKind => (deps.personalWorkspaces(row.email) && useOf(row) === 'personal' ? 'personal' : 'work')
const wantsSecond = (deps: SignUpDeps, row: Row): boolean => deps.personalWorkspaces(row.email) && row.use === 'both'
const nameOf = (row: Row, kind: WorkspaceKind): string => (kind === 'personal' && row.home ? row.home : row.name)

export const HOME_HELLO = 'Say hello, ask me what you need to know, and recommend a crew before you add anybody.'

function greeting(deps: SignUpDeps, row: Row, kind: WorkspaceKind): string {
    const use = useOf(row)
    const business = `My business is called ${row.name}${row.line ? ` and this is what we do: ${row.line}` : ''}.`
    if (kind === 'personal') return `Hi Butler, I just signed up. This workspace is for my home and personal life${row.home ? `. I call it ${row.home}` : ''}. ${HOME_HELLO}`
    if (deps.personalWorkspaces(row.email) && use === 'both') return `Hi Chief, I just signed up. ${business} My personal life has a workspace of its own, so this one is only for the business. ${HOME_HELLO}`
    if (use === 'personal') return `Hi Chief, I just signed up. I want a crew for my personal life, not for a business. I call it ${row.home}. Say hello, ask me what you need to know, and recommend a crew before you add anybody.`
    if (use === 'both') return `Hi Chief, I just signed up. ${business} I also want a crew for my personal life, called ${row.home}: keep it in its own Dept. with that name, and make that Dept. if it is not there. Say hello, ask me what you need to know, and recommend a crew before you add anybody: the business first, then my personal life.`
    if (use === 'business') return `Hi Chief, I just signed up. ${business} Say hello, ask me what you need to know, and recommend a crew before you add anybody.`
    return 'Hi Chief, I just signed up. Say hello, ask me what I want a crew for, and recommend one before you add anybody.'
}

export const failure = (err: unknown) => (err instanceof HubFailed ? `${err.status} ${err.reason ?? err.message}` : err instanceof Error ? err.message : 'unknown')
export const machineNotUp = (err: unknown) => err instanceof HubFailed && /machine|no server/i.test(`${err.reason ?? ''} ${err.message}`)
export const refused = (err: unknown) => err instanceof HubFailed && err.status >= 400 && err.status < 500 && !machineNotUp(err)

export type SignUpOutcome = 'done' | 'waits' | 'locked' | 'none'

// What differs between one workspace and the next: the first of a sign-up, the Personal one beside it, and the one a
// customer turns on later (lib/other-workspace.ts).
export type Making = {
    // The Checkout that pays for it, and the name the hub keeps it under: a second call never makes a second one.
    checkoutId: string
    externalId: string
    name: string
    email: string
    greeting: string
    save: () => Promise<unknown>
    // Its first month of the plan's credits.
    credits: () => Promise<unknown>
    made?: () => Promise<unknown>
    more?: (workspaceId: number) => Promise<unknown>
}

// How far one workspace has come.
export type Part = { workspaceId?: number; greeted?: boolean; invited?: boolean }

// One workspace, as far as it can go now: made, its lead ready, the customer let in.
export async function makeWorkspace(deps: SignUpDeps, making: Making, part: Part, kind: WorkspaceKind): Promise<'ready' | 'waits'> {
    if (part.workspaceId === undefined) {
        part.workspaceId = await createWorkspace(deps, making.externalId, making.name, kind)
        // Before the row says it is made, so a failure here is tried again: a Personal workspace is never taken for a Work one.
        if (deps.personalWorkspaces(making.email)) await noteWorkspace(deps.kv, making.checkoutId, kind, part.workspaceId)
        await making.save()
        await making.made?.()
    }
    const workspaceId = part.workspaceId
    const { setup } = workspaceView.parse(await deps.signUpOrg('getWorkspace', { params: { workspaceId } }))
    if (setup?.status === 'pending' || setup?.status === 'running') return 'waits'
    const leadId = await leadIdOf(deps, workspaceId, kind)
    if (part.invited) return 'ready'

    // None of these keeps the customer out: the credits, the tools and the guide have a sweep of their own.
    const missed: string[] = []
    for (const [what, work] of [
        ['credits', making.credits],
        ['tools', () => deps.prepareChief(workspaceId)],
        ['check-in', () => checkIn(deps, workspaceId, leadId, kind)],
        ['home Dept.', () => Promise.resolve(making.more?.(workspaceId))],
    ] as const) await work().catch(work).catch((err: unknown) => missed.push(`${what}: ${failure(err)}`))
    if (missed.length > 0) console.error('[crew-cubed-service] sign-up: left for later', workspaceId, missed.join('; '))
    // The lead's first message runs on the plan's credits. Marked first: better never than twice.
    if (deps.planCredits > 0 && !part.greeted) {
        part.greeted = true
        await making.save()
        await deps
            .signUpOrg('runWorkspaceTool', { params: { workspaceId, tool: 'send_message' }, body: { agentId: leadId, message: making.greeting, waitSeconds: 1 } })
            .catch((err: unknown) => console.error('[crew-cubed-service] sign-up: the lead did not say hello', workspaceId, failure(err)))
    }
    // Last, so nobody signs in to an empty workspace. The hub sends no email of its own.
    await deps.signUpOrg('addWorkspaceMember', { params: { workspaceId }, body: { email: making.email, role: 'admin', notify: false } }).catch((err: unknown) => {
        if (!(err instanceof HubFailed && err.reason === 'alreadyMember')) throw err
    })
    part.invited = true
    await making.save()
    return 'ready'
}

// A month of the plan's credits for a workspace made beside the first, which gets its own with its invoice.
export const startCredits = (deps: SignUpDeps, workspaceId: number, externalId: string) =>
    deps.planCredits > 0 && deps.billingOrg ? payOwed(deps, workspaceId, { sessionId: `plan-start:${externalId}`, credits: deps.planCredits }) : Promise.resolve()

// `part` is the row itself for the first workspace and `row.second` for the Personal one beside a Work one; both are saved with the row.
function workspaceSteps(deps: SignUpDeps, id: string, row: Row, part: Part, kind: WorkspaceKind, first: boolean): Promise<'ready' | 'waits'> {
    const externalId = first ? id : `${id}${SECOND_ENDING}`
    return makeWorkspace(
        deps,
        {
            checkoutId: id,
            externalId,
            name: nameOf(row, kind),
            email: row.email,
            greeting: greeting(deps, row, kind),
            save: () => saveRow(deps, id, row),
            // The first workspace's month comes with its invoice. The one beside it starts with a month of its own, then follows each renewal.
            credits: () => (first ? giveReadyMonths(deps, id) : startCredits(deps, part.workspaceId as number, externalId)),
            ...(first ? { made: () => deps.kv(['HSET', EMAILS, emailHash(row.email), id]), more: (workspaceId: number) => homeDept(deps, workspaceId, row) } : {}),
        },
        part,
        kind,
    )
}

function againNote(row: Row): string {
    if (row.closedBefore?.length) return ` The same customer has workspace ${row.closedBefore.join(' and ')} closed from a plan that ended. If they want it back, ask Claude Code to bring it back, so the new plan pays for it.`
    return row.again ? ' The same email address already bought a workspace before: check with them in case it was a mistake.' : ''
}

async function steps(deps: SignUpDeps, id: string, row: Row): Promise<SignUpOutcome> {
    if (row.workspaceId === undefined) {
        if (!row.email) throw new Error('Stripe has no email address for it')
        const before = await deps.kv(['HGET', EMAILS, emailHash(row.email)])
        row.again = typeof before === 'string' && before !== id
        if (row.again) row.closedBefore = await closedOf(deps.kv, String(before))
    }
    if ((await workspaceSteps(deps, id, row, row, firstKind(deps, row), true)) === 'waits') return 'waits'
    const workspaceId = row.workspaceId as number
    // The Personal workspace of somebody who asked for both. The one email names both, so it waits for this one too.
    if (wantsSecond(deps, row)) {
        row.second ??= {}
        if ((await workspaceSteps(deps, id, row, row.second, 'personal', false)) === 'waits') return 'waits'
    }
    if (!deps.sendMail) throw new Error('No email service is set up')
    await deps.sendMail(welcomeEmail(row.email, { greetingName: row.greetingName, name: row.name, use: useOf(row), home: row.home, credits: deps.planCredits, ownWorkspaces: deps.personalWorkspaces(row.email) }), `sign-up-${id}`)
    await deps.kv(['SET', doneKey(id), String(workspaceId), 'EX', DONE_KEPT_SECONDS])
    // The customer's name and address leave our store with the row.
    await deps.kv(['HDEL', ROWS, id])
    const beside = row.second?.workspaceId === undefined ? '' : ` Their Personal workspace is ${row.second.workspaceId}.`
    await tellJason(deps, `A new customer is set up in workspace ${workspaceId} and the welcome email is sent.${beside}${againNote(row)}`)
    return 'done'
}

// Never the customer's own words: this text reaches Jason through an AI, and the logs.
async function trouble(deps: SignUpDeps, id: string, what: string, refusal: boolean, now: number): Promise<void> {
    const row = await readRow(deps, id)
    if (!row || (!refusal && now - row.since < TROUBLE_AFTER_MS)) return
    // Again after a day, or when what only took long is now refused.
    if (row.told && now - row.told.at < REMIND_AFTER_MS && (row.told.refused || !refusal)) return
    const where = row.workspaceId === undefined ? `(Stripe checkout ${id}) has no workspace yet` : row.invited ? `can sign in to workspace ${row.workspaceId} but has no welcome email yet` : `has workspace ${row.workspaceId}, not finished`
    if (await tellJason(deps, `A paid sign-up ${where}: ${what}. The service keeps trying every 15 minutes.`)) await saveRow(deps, id, { ...row, told: { at: now, refused: refusal } })
}

// Takes one sign-up as far as it can go now.
export async function advanceSignUp(deps: SignUpDeps, id: string, now = Date.now()): Promise<SignUpOutcome> {
    const mine = randomUUID()
    // Another run may be just ending, and the hub says `ready` only once.
    for (let attempt = 1; (await deps.kv(['SET', lockKey(id), mine, 'NX', 'EX', LOCK_SECONDS])) !== 'OK'; attempt++) {
        if (attempt >= 5) return 'locked'
        await deps.wait(3_000)
    }
    try {
        for (let attempt = 1; ; attempt++) {
            const row = await readRow(deps, id)
            if (!row) return 'none'
            // Done while an older run still held its copy.
            if (await deps.kv(['GET', doneKey(id)])) return void (await deps.kv(['HDEL', ROWS, id])), 'none'
            // Refunded and cancelled meanwhile: what was made is closed with its plan (lib/plan-end.ts).
            if (await endedAlready(deps.kv, id)) {
                await deps.kv(['SET', doneKey(id), 'ended', 'EX', DONE_KEPT_SECONDS])
                await deps.kv(['HDEL', ROWS, id])
                return 'none'
            }
            try {
                const outcome = await steps(deps, id, row)
                if (outcome === 'waits') await trouble(deps, id, 'the hub is still setting it up', false, now)
                return outcome
            } catch (err) {
                console.error('[crew-cubed-service] sign-up: stopped', id, failure(err))
                if (!refused(err) && !machineNotUp(err) && attempt < TRIES) {
                    await deps.wait(attempt * 5_000)
                    continue
                }
                await trouble(deps, id, failure(err), !machineNotUp(err), now)
                return 'waits'
            }
        }
    } finally {
        if ((await deps.kv(['GET', lockKey(id)])) === mine) await deps.kv(['DEL', lockKey(id)])
    }
}

export async function sweepSignUps(deps: SignUpDeps, now = Date.now()): Promise<void> {
    for (const { id } of await allRows(deps)) {
        await advanceSignUp(deps, id, now).catch(err => console.error('[crew-cubed-service] sign-up: sweep failed', id, failure(err)))
    }
}

// The hub says a workspace's setup ended, well or not: only a signal, everything is read again.
export async function workspaceSetUp(deps: SignUpDeps, workspaceId: number): Promise<void> {
    const found = (await allRows(deps)).find(({ row }) => row.workspaceId === workspaceId || row.second?.workspaceId === workspaceId)
    if (found) await advanceSignUp(deps, found.id)
}

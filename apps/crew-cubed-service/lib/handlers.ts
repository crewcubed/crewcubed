// The phone's /v1 endpoints (packages/contracts/src/crew-cubed-service.ts), each through the organization API.
import { installCoreTemplateSchema, moveCrewMemberSchema, newDeptSchema, organizationTemplateSchema, renameDeptSchema, renameWorkspaceSchema, saveAsTemplateSchema, switchCrewMemberSchema, teamMemberSchema, type CoreCrewCatalog, type Dept, type InstalledCoreTemplate, type MovedCrewMember, type PictureNames, type RenamedWorkspace, type SavedTemplate, type ServiceAbilities, type SwitchedCrewMember } from '@rerun/contracts'
import { z } from 'zod'

import { CORE_CREW_ART } from '../catalog/art.js'
import { wearOwnCubes } from './core-cubes.js'
import { createDeptNamed, crewNames, offeredTemplates, installDept, installOne, listBoxes, listed, renameDeptTo, withoutThoseHere } from './depts.js'
import { ServiceError } from './errors.js'
import { HubFailed, HubNotFound, type OrgCall } from './hub.js'
import { homeUseCases } from './home-crew.js'
import { requireAdmin, type Caller } from './identity.js'
import type { WorkspaceKind } from './workspace-kind.js'

export async function catalog(org: OrgCall, workspaceId: number, kind: WorkspaceKind = 'work'): Promise<CoreCrewCatalog> {
    const { core, library } = await offeredTemplates(org, workspaceId, kind)
    return { kind, core: core.map(template => ({ id: template.id, name: template.name, description: template.description, members: template.coworkers.map(member => ({ ...member, ...(kind === 'personal' && { skills: homeUseCases(template.name, member.name) }) })), art: CORE_CREW_ART[template.id] ?? null })), library }
}

const boxes = (org: OrgCall, caller: Caller) => listBoxes(org, caller.workspaceId)

export async function listDepts(org: OrgCall, caller: Caller): Promise<{ depts: Dept[] }> {
    return { depts: (await boxes(org, caller)).map(({ id, name }) => ({ id, name })) }
}

async function deptById(org: OrgCall, caller: Caller, deptId: string) {
    const dept = (await boxes(org, caller)).find(box => box.id === deptId)
    if (!dept) throw new ServiceError('deptNotFound', 'This Dept. no longer exists.')
    return dept
}

// A template of the other kind of workspace is not in this one's library, so it is refused like any stranger.
export async function installTemplate(org: OrgCall, caller: Caller, body: unknown, kind: WorkspaceKind = 'work'): Promise<InstalledCoreTemplate> {
    requireAdmin(caller)
    const input = parse(installCoreTemplateSchema, body)
    const { core, library } = await offeredTemplates(org, caller.workspaceId, kind)
    if (![...core, ...library].some(template => template.id === input.templateId)) throw new ServiceError('notInCatalog', 'This template is not in the Crew Cubed library.')
    const dept = installDept(await boxes(org, caller), input.deptId)
    const chosen = core.find(template => template.id === input.templateId)
    const wanted = kind === 'personal' && chosen ? withoutThoseHere(chosen, core, await crewNames(org, caller.workspaceId)) : [input.templateId]
    if (wanted.length === 0) throw new ServiceError('alreadyInstalled', `${listed(chosen?.coworkers.map(member => member.name) ?? [])} ${chosen?.coworkers.length === 1 ? 'is' : 'are'} already in your crew.`)
    const coworkerIds: string[] = []
    for (const templateId of wanted) coworkerIds.push(...((entry => (entry.alreadyInstalled ? [] : entry.coworkerIds))(await installOne(org, caller.workspaceId, templateId, dept))))
    if (coworkerIds.length === 0) throw new ServiceError('alreadyInstalled', `This template is already in your workspace.`)
    if (core.some(template => template.id === input.templateId)) await wearOwnCubes(org, org, caller.workspaceId, coworkerIds)
    const landed = dept ?? (await boxes(org, caller))[0]
    if (!landed) throw new ServiceError('hubUnavailable', 'The template could not be installed. Try again in a moment.')
    return { templateId: input.templateId, deptId: landed.id, memberIds: coworkerIds, warnings: [] }
}

export async function createDept(org: OrgCall, caller: Caller, body: unknown): Promise<Dept> {
    requireAdmin(caller)
    const { name } = parse(newDeptSchema, body)
    const made = await createDeptNamed(org, caller.workspaceId, name)
    return { id: made.id, name: made.name }
}

export async function renameDept(org: OrgCall, caller: Caller, deptId: string, body: unknown): Promise<Dept> {
    requireAdmin(caller)
    const { name } = parse(renameDeptSchema, body)
    return renameDeptTo(org, caller.workspaceId, deptId, name)
}

// The caller's own workspace and only its name: the hub's call can also change what a workspace is found by.
export async function renameWorkspace(org: OrgCall, caller: Caller, body: unknown): Promise<RenamedWorkspace> {
    requireAdmin(caller)
    const { name } = parse(renameWorkspaceSchema, body)
    await org('updateWorkspace', { params: { workspaceId: caller.workspaceId }, body: { name } })
    return { id: caller.workspaceId, name }
}

export async function deleteDept(org: OrgCall, caller: Caller, deptId: string): Promise<undefined> {
    requireAdmin(caller)
    const dept = await deptById(org, caller, deptId)
    if (dept.coworkerCount > 0) throw new ServiceError('deptNotEmpty', `Move or remove the Crew Members of ${dept.name} first.`)
    try {
        await org('deleteBox', { params: { workspaceId: caller.workspaceId, boxId: deptId }, query: { confirm: 'true' } })
    } catch (err) {
        if (err instanceof HubNotFound) throw new ServiceError('deptNotFound', 'This Dept. no longer exists.')
        throw err
    }
    return undefined
}

export async function moveCrewMember(org: OrgCall, caller: Caller, crewMemberId: string, body: unknown): Promise<MovedCrewMember> {
    requireAdmin(caller)
    const { deptId } = parse(moveCrewMemberSchema, body)
    await deptById(org, caller, deptId)
    try {
        await org('updateCoworker', { params: { workspaceId: caller.workspaceId, coworkerId: crewMemberId }, body: { spaceId: deptId } })
    } catch (err) {
        if (err instanceof HubNotFound) throw new ServiceError('crewMemberNotFound', 'This Crew Member no longer exists.')
        throw err
    }
    return { crewMemberId, deptId }
}

// The hub refuses a switch-on in its own words ("coworker", its plans): the phone gets ours.
const SWITCH_ON_REFUSALS: Record<string, string> = {
    noFreeCoworkerSlot: 'No free Crew Member slot on your plan. Switch another Crew Member off first.',
    templateSubscriptionEnded: 'This Crew Member came from a template whose subscription ended, so it cannot be switched on.',
}

export async function switchCrewMember(org: OrgCall, caller: Caller, crewMemberId: string, body: unknown): Promise<SwitchedCrewMember> {
    requireAdmin(caller)
    const { on } = parse(switchCrewMemberSchema, body)
    try {
        await org('updateCoworker', { params: { workspaceId: caller.workspaceId, coworkerId: crewMemberId }, body: { active: on } })
    } catch (err) {
        if (err instanceof HubNotFound) throw new ServiceError('crewMemberNotFound', 'This Crew Member no longer exists.')
        const refusal = err instanceof HubFailed && err.reason ? SWITCH_ON_REFUSALS[err.reason] : undefined
        if (refusal) throw new ServiceError('cannotSwitchOn', refusal)
        if (err instanceof HubFailed && err.status < 500) throw new ServiceError('cannotSwitchOn', on ? 'This Crew Member cannot be switched on right now.' : 'This Crew Member cannot be switched off right now.')
        throw err
    }
    return { crewMemberId, on }
}

const teamAnswer = z.object({ members: z.array(teamMemberSchema) })

async function onOrgTeam(org: OrgCall, caller: Caller): Promise<boolean> {
    return teamAnswer.parse(await org('listTeam')).members.some(member => member.userId === caller.userId)
}

export async function abilities(org: OrgCall, caller: Caller): Promise<ServiceAbilities> {
    return { orgTeam: await onOrgTeam(org, caller) }
}

const libraryAnswer = z.object({ images: z.array(z.object({ id: z.string(), name: z.string() })) })

export async function pictureNames(org: OrgCall): Promise<PictureNames> {
    return { names: Object.fromEntries(libraryAnswer.parse(await org('listCoworkerImages')).images.map(image => [image.id, image.name])) }
}

export async function saveAsTemplate(org: OrgCall, caller: Caller, crewMemberId: string, body: unknown): Promise<SavedTemplate> {
    const { name, description } = parse(saveAsTemplateSchema, body)
    if (!(await onOrgTeam(org, caller))) throw new ServiceError('notOrgTeam', 'Only the Crew Cubed team can save a template.')
    try {
        const template = organizationTemplateSchema.parse(await org('createTemplate', { body: { name, description: description ?? '', workspaceId: caller.workspaceId, coworkerIds: [crewMemberId] } }))
        return { templateId: template.id, name: template.name }
    } catch (err) {
        if (err instanceof HubNotFound) throw new ServiceError('crewMemberNotFound', 'This Crew Member no longer exists.')
        throw err
    }
}

export function parse<T>(schema: z.ZodType<T>, body: unknown): T {
    const parsed = schema.safeParse(body)
    if (!parsed.success) throw new ServiceError('badInput', parsed.error.issues[0]?.message ?? 'The request is not valid.')
    return parsed.data
}

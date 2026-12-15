// The phone's /v1 endpoints (packages/contracts/src/crew-cubed-service.ts), each through the organization API.
import { installCoreTemplateSchema, moveCrewMemberSchema, newDeptSchema, organizationTemplateSchema, renameDeptSchema, sameDeptName, saveAsTemplateSchema, teamMemberSchema, type CoreCrewCatalog, type Dept, type InstalledCoreTemplate, type MovedCrewMember, type PictureNames, type SavedTemplate, type ServiceAbilities } from '@rerun/contracts'
import { z } from 'zod'

import { CORE_CREW_ART } from '../catalog/art.js'
import { ServiceError } from './errors.js'
import { HubNotFound, type OrgCall } from './hub.js'
import { requireAdmin, type Caller } from './identity.js'

const templatesAnswer = z.object({ data: z.array(organizationTemplateSchema) })
const boxesAnswer = z.object({ boxes: z.array(z.object({ id: z.string(), name: z.string(), coworkerCount: z.number().int() })) })
const installAnswer = z.object({ installed: z.array(z.object({ templateId: z.string(), coworkerIds: z.array(z.string()), alreadyInstalled: z.boolean() })) })


export async function catalog(org: OrgCall): Promise<CoreCrewCatalog> {
    const { data } = templatesAnswer.parse(await org('listTemplates'))
    return { core: data.filter(template => template.reach.kind === 'all').map(template => ({ id: template.id, name: template.name, description: template.description, members: template.coworkers, art: CORE_CREW_ART[template.id] ?? null })) }
}

async function boxes(org: OrgCall, caller: Caller) {
    return boxesAnswer.parse(await org('listBoxes', { params: { workspaceId: caller.workspaceId } })).boxes
}

export async function listDepts(org: OrgCall, caller: Caller): Promise<{ depts: Dept[] }> {
    return { depts: (await boxes(org, caller)).map(({ id, name }) => ({ id, name })) }
}

async function deptById(org: OrgCall, caller: Caller, deptId: string) {
    const dept = (await boxes(org, caller)).find(box => box.id === deptId)
    if (!dept) throw new ServiceError('deptNotFound', 'This Dept. no longer exists.')
    return dept
}

export async function installTemplate(org: OrgCall, caller: Caller, body: unknown): Promise<InstalledCoreTemplate> {
    requireAdmin(caller)
    const input = parse(installCoreTemplateSchema, body)
    if (!(await catalog(org)).core.some(template => template.id === input.templateId)) throw new ServiceError('notInCatalog', 'This template is not in the Crew Cubed library.')
    const all = await boxes(org, caller)
    const dept = input.deptId === undefined ? all[0] : all.find(box => box.id === input.deptId)
    if (!dept && input.deptId !== undefined) throw new ServiceError('deptNotFound', 'This Dept. no longer exists.')
    if (dept && all.filter(box => sameDeptName(box.name, dept.name)).length > 1) throw new ServiceError('duplicateDeptName', `Two Depts. are called ${dept.name}. Rename one first.`)
    const { installed } = installAnswer.parse(await org('installTemplates', { params: { workspaceId: caller.workspaceId }, body: { templates: [{ id: input.templateId, ...(dept ? { box: dept.name } : {}) }] } }))
    const result = installed.find(entry => entry.templateId === input.templateId)
    if (!result) throw new ServiceError('hubUnavailable', 'The template could not be installed. Try again in a moment.')
    if (result.alreadyInstalled) throw new ServiceError('alreadyInstalled', `This template is already in your workspace.`)
    const landed = dept ?? (await boxes(org, caller))[0]
    if (!landed) throw new ServiceError('hubUnavailable', 'The template could not be installed. Try again in a moment.')
    return { templateId: input.templateId, deptId: landed.id, memberIds: result.coworkerIds, warnings: [] }
}

export async function createDept(org: OrgCall, caller: Caller, body: unknown): Promise<Dept> {
    requireAdmin(caller)
    const { name } = parse(newDeptSchema, body)
    if ((await boxes(org, caller)).some(box => sameDeptName(box.name, name))) throw new ServiceError('duplicateDeptName', `A Dept. called ${name} already exists.`)
    await org('createBoxes', { params: { workspaceId: caller.workspaceId }, body: { names: [name] } })
    const made = (await boxes(org, caller)).find(box => sameDeptName(box.name, name))
    if (!made) throw new ServiceError('hubUnavailable', 'The Dept. could not be created. Try again in a moment.')
    return { id: made.id, name: made.name }
}

export async function renameDept(org: OrgCall, caller: Caller, deptId: string, body: unknown): Promise<Dept> {
    requireAdmin(caller)
    const { name } = parse(renameDeptSchema, body)
    const all = await boxes(org, caller)
    if (!all.some(box => box.id === deptId)) throw new ServiceError('deptNotFound', 'This Dept. no longer exists.')
    if (all.some(box => box.id !== deptId && sameDeptName(box.name, name))) throw new ServiceError('duplicateDeptName', `A Dept. called ${name} already exists.`)
    await org('renameBox', { params: { workspaceId: caller.workspaceId, boxId: deptId }, body: { name } })
    return { id: deptId, name }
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

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
    const parsed = schema.safeParse(body)
    if (!parsed.success) throw new ServiceError('badInput', parsed.error.issues[0]?.message ?? 'The request is not valid.')
    return parsed.data
}

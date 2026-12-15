// The phone's /v1 endpoints (packages/contracts/src/crew-cubed-service.ts), each through the organization API.
import { installCoreTemplateSchema, newDeptSchema, organizationTemplateSchema, renameDeptSchema, sameDeptName, type CoreCrewCatalog, type Dept, type InstalledCoreTemplate } from '@rerun/contracts'
import { z } from 'zod'

import art from '../catalog/art.json' with { type: 'json' }
import { ServiceError } from './errors'
import { HubNotFound, type OrgCall } from './hub'
import { requireAdmin, type Caller } from './identity'

const templatesAnswer = z.object({ data: z.array(organizationTemplateSchema) })
const boxesAnswer = z.object({ boxes: z.array(z.object({ id: z.string(), name: z.string(), coworkerCount: z.number().int() })) })
const installAnswer = z.object({ installed: z.array(z.object({ templateId: z.string(), coworkerIds: z.array(z.string()), alreadyInstalled: z.boolean() })) })

const ART = art as Record<string, string>

export async function catalog(org: OrgCall): Promise<CoreCrewCatalog> {
    const { data } = templatesAnswer.parse(await org('listTemplates'))
    return { core: data.filter(template => template.reach.kind === 'all').map(template => ({ id: template.id, name: template.name, description: template.description, members: template.coworkers, art: ART[template.id] ?? null })) }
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
    const dept = all.find(box => box.id === input.deptId)
    if (!dept) throw new ServiceError('deptNotFound', 'This Dept. no longer exists.')
    if (all.filter(box => sameDeptName(box.name, dept.name)).length > 1) throw new ServiceError('duplicateDeptName', `Two Depts. are called ${dept.name}. Rename one first.`)
    const { installed } = installAnswer.parse(await org('installTemplates', { params: { workspaceId: caller.workspaceId }, body: { templates: [{ id: input.templateId, box: dept.name }] } }))
    const result = installed.find(entry => entry.templateId === input.templateId)
    if (!result) throw new ServiceError('hubUnavailable', 'The template could not be installed. Try again in a moment.')
    if (result.alreadyInstalled) throw new ServiceError('alreadyInstalled', `This template is already in your workspace.`)
    return { templateId: input.templateId, deptId: dept.id, memberIds: result.coworkerIds, warnings: [] }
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

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
    const parsed = schema.safeParse(body)
    if (!parsed.success) throw new ServiceError('badInput', parsed.error.issues[0]?.message ?? 'The request is not valid.')
    return parsed.data
}

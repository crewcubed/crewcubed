// The Dept. and template logic both doors share: the phone's /v1 handlers and Chief's tools
// (docs/crew-cubed/chief-powers.md, "One core, two doors"). Admin checks stay with the phone's door.
import { organizationTemplateSchema, sameDeptName, type OrganizationTemplate } from '@rerun/contracts'
import { z } from 'zod'

import { LIBRARY_COPIES } from '../catalog/library.js'
import { ServiceError } from './errors.js'
import type { CallInput } from './hub.js'
import { templateIsFor, type WorkspaceKind } from './workspace-kind.js'

// Any caller that may reach these operations: the app's and Chief's both can.
type Call<Op extends string> = (operation: Op, input?: CallInput) => Promise<unknown>

const templatesAnswer = z.object({ data: z.array(organizationTemplateSchema) })
const boxesAnswer = z.object({ boxes: z.array(z.object({ id: z.string(), name: z.string(), coworkerCount: z.number().int() })) })
const installAnswer = z.object({ installed: z.array(z.object({ templateId: z.string(), coworkerIds: z.array(z.string()), alreadyInstalled: z.boolean() })) })

export type Box = z.infer<typeof boxesAnswer>['boxes'][number]
export type InstallEntry = z.infer<typeof installAnswer>['installed'][number]

export type LibraryCopy = { id: string; slug: string }
export type Offered = { core: OrganizationTemplate[]; library: LibraryCopy[] }

// The templates this workspace may install, open to all or to it by name: the Core Crew, and our copies of Rerun's library.
// The plain "Core Crew" (no trade after it) leads the list, as on the desktop (Jason, 2026-12-17): the hub
// lists it last, being the newest.
export function plainCoreCrewFirst<T extends { name: string }>(templates: T[]): T[] {
    return [...templates.filter(isPlain), ...templates.filter(template => !isPlain(template))]
}
// The plain Home Crew leads a Personal workspace's list the same way.
const isPlain = (template: { name: string }) => ['core crew', 'home crew'].includes(template.name.trim().toLowerCase())
export const plainCoreCrew = <T extends { name: string }>(templates: T[]): T | undefined => templates.find(isPlain)

// `kind`: a Work workspace is offered the Core Crews and our library; a Personal one the Home Crews only.
export async function offeredTemplates(org: Call<'listTemplates'>, workspaceId: number, kind: WorkspaceKind = 'work'): Promise<Offered> {
    const isOpen = ({ reach }: OrganizationTemplate) => reach.kind === 'all' || (reach.kind === 'chosen' && reach.workspaceIds.includes(workspaceId))
    const offered = templatesAnswer.parse(await org('listTemplates')).data.filter(template => isOpen(template) && templateIsFor(template, kind))
    return {
        core: plainCoreCrewFirst(offered.filter(template => !(template.id in LIBRARY_COPIES))),
        library: offered.flatMap(template => (LIBRARY_COPIES[template.id] ? [{ id: template.id, slug: LIBRARY_COPIES[template.id] as string }] : [])),
    }
}

export async function coreTemplates(org: Call<'listTemplates'>, workspaceId: number, kind: WorkspaceKind = 'work'): Promise<OrganizationTemplate[]> {
    return (await offeredTemplates(org, workspaceId, kind)).core
}

export async function listBoxes(org: Call<'listBoxes'>, workspaceId: number): Promise<Box[]> {
    return boxesAnswer.parse(await org('listBoxes', { params: { workspaceId } })).boxes
}

// The Dept. an install goes into, refused when two Depts. share its name (the hub installs by name).
export function installDept(all: Box[], deptId: string | undefined): Box | undefined {
    const dept = deptId === undefined ? all[0] : all.find(box => box.id === deptId)
    if (!dept && deptId !== undefined) throw new ServiceError('deptNotFound', 'This Dept. no longer exists.')
    if (dept && all.filter(box => sameDeptName(box.name, dept.name)).length > 1) throw new ServiceError('duplicateDeptName', `Two Depts. are called ${dept.name}. Rename one first.`)
    return dept
}

export async function installOne(org: Call<'installTemplates'>, workspaceId: number, templateId: string, dept: Box | undefined, timeoutMs?: number): Promise<InstallEntry> {
    const { installed } = installAnswer.parse(await org('installTemplates', { params: { workspaceId }, body: { templates: [{ id: templateId, ...(dept ? { box: dept.name } : {}) }] }, timeoutMs }))
    const result = installed.find(entry => entry.templateId === templateId)
    if (!result) throw new ServiceError('hubUnavailable', 'The template could not be installed. Try again in a moment.')
    return result
}

const crewAnswer = z.object({ agents: z.array(z.object({ name: z.string() })) })
export const crewNames = async (org: Call<'listCoworkers'>, workspaceId: number): Promise<Set<string>> =>
    new Set(crewAnswer.parse(await org('listCoworkers', { params: { workspaceId } })).agents.map(member => member.name.trim().toLowerCase()))
export const listed = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

// A home has one of each Crew Member: the Home Crew also comes one by one. The templates that bring only who is missing,
// none when everybody is here. Without a template of one for somebody missing, the whole is added as asked.
export function withoutThoseHere(template: OrganizationTemplate, offered: OrganizationTemplate[], here: Set<string>): string[] {
    const isHere = (member: { name: string }) => here.has(member.name.trim().toLowerCase())
    const missing = template.coworkers.filter(member => !isHere(member))
    if (missing.length === template.coworkers.length) return [template.id]
    const alone = missing.map(member => offered.find(one => one.coworkers.length === 1 && one.coworkers[0]?.name === member.name)?.id)
    return alone.every(id => id !== undefined) ? (alone as string[]) : [template.id]
}

export async function createDeptNamed(org: Call<'listBoxes' | 'createBoxes'>, workspaceId: number, name: string): Promise<Box> {
    if ((await listBoxes(org, workspaceId)).some(box => sameDeptName(box.name, name))) throw new ServiceError('duplicateDeptName', `A Dept. called ${name} already exists.`)
    await org('createBoxes', { params: { workspaceId }, body: { names: [name] } })
    const made = (await listBoxes(org, workspaceId)).find(box => sameDeptName(box.name, name))
    if (!made) throw new ServiceError('hubUnavailable', 'The Dept. could not be created. Try again in a moment.')
    return made
}

export async function renameDeptTo(org: Call<'listBoxes' | 'renameBox'>, workspaceId: number, deptId: string, name: string): Promise<{ id: string; name: string }> {
    const all = await listBoxes(org, workspaceId)
    if (!all.some(box => box.id === deptId)) throw new ServiceError('deptNotFound', 'This Dept. no longer exists.')
    if (all.some(box => box.id !== deptId && sameDeptName(box.name, name))) throw new ServiceError('duplicateDeptName', `A Dept. called ${name} already exists.`)
    await org('renameBox', { params: { workspaceId, boxId: deptId }, body: { name } })
    return { id: deptId, name }
}

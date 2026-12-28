// [CREW-CUBED] What each Crew Member of a Core Crew really does. The hub lists a template's members with an empty role, so
// Chief guessed from the name and promised a customer calls that Grace does not take (2026-12-27). Their one-line jobs are read
// where the template was captured, the Template Studio: its Dept. has the name of the line, so a new crew needs nothing here.
import type { OrganizationTemplate } from '@rerun/contracts'
import { z } from 'zod'

import type { ChiefOperation, OrgCall } from './hub.js'

const depts = z.object({ boxes: z.array(z.object({ id: z.string(), name: z.string() })) })
const crew = z.object({ agents: z.array(z.looseObject({ name: z.string(), description: z.string().nullish(), space_id: z.string().nullish() })) })
const plain = (text: string) => text.trim().toLowerCase()
const lineOf = (template: OrganizationTemplate) => plain(template.name.replace(/^(core|home) crew · /i, ''))

export const JOB_READS = 2
export const lacksJobs = (template: OrganizationTemplate): boolean => template.sourceWorkspaceId !== null && template.coworkers.some(member => !member.role)

// Throws when the jobs cannot be read: a card is compared word for word when it is approved, so it never shows some of them.
// Only for the templates of our own library, whose source is our Studio.
export async function withJobs(org: OrgCall<Extract<ChiefOperation, 'listBoxes' | 'listCoworkers'>>, template: OrganizationTemplate): Promise<OrganizationTemplate> {
    if (template.sourceWorkspaceId === null || !lacksJobs(template)) return template
    const params = { workspaceId: template.sourceWorkspaceId }
    const [{ boxes }, { agents }] = await Promise.all([org('listBoxes', { params }).then(answer => depts.parse(answer)), org('listCoworkers', { params }).then(answer => crew.parse(answer))])
    const here = new Set(boxes.filter(box => plain(box.name) === lineOf(template)).map(box => box.id))
    const jobs = new Map(agents.filter(agent => agent.space_id && here.has(agent.space_id)).map(agent => [plain(agent.name), (agent.description ?? '').replace(/\s+/g, ' ').trim()]))
    return { ...template, coworkers: template.coworkers.map(member => ({ ...member, role: member.role || jobs.get(plain(member.name)) || '' })) }
}

// [CREW-CUBED] Who in the crew has the skill for a request (docs/crew-cubed/chief-powers.md): the lead does not carry the
// crew's skills, it knows whose they are and hands the work over. With nobody here for it, whose template brings it.
import { z } from 'zod'

import { ChiefRefusal } from './chief-errors.js'
import type { ChiefCall } from './hub.js'
import { homeUseCases } from './home-crew.js'
import type { OrganizationTemplate } from '@rerun/contracts'

type Skill = { name: string; does: string }
export type CrewSkills = { crewMember: string; skills: Skill[] | 'notRead' }

// One hub call a Crew Member, within a minute's budget (chief-limits.ts workspaceHubCallsPerMinute).
export const MOST_READ = 30
const AT_ONCE = 5

const skillsAnswer = z.object({ skills: z.array(z.looseObject({ name: z.string(), description: z.string().nullish() })) })
// How to use an app ("gmail-usage") comes with the app and is no job anybody asks for.
const isJob = (name: string) => !/-usage$/.test(name)
const firstSentence = (text: string) => (text.match(/^.*?[.!?](?=\s|$)/s)?.[0] ?? text).trim().slice(0, 160)

export async function crewSkills(org: ChiefCall, workspaceId: number, crew: { id: string; name: string }[]): Promise<CrewSkills[]> {
    if (crew.length > MOST_READ) throw new ChiefRefusal('refused', `This crew is too large to read at once. Name up to ${MOST_READ} Crew Members who could do it, from what each one is for.`)
    const read: CrewSkills[] = []
    for (let from = 0; from < crew.length; from += AT_ONCE)
        read.push(
            ...(await Promise.all(
                crew.slice(from, from + AT_ONCE).map(async ({ id, name }): Promise<CrewSkills> => {
                    const raw = await org('runWorkspaceTool', { params: { workspaceId, tool: 'list_skills' }, body: { agentId: id } }).catch(() => null)
                    const found = skillsAnswer.safeParse(raw)
                    return { crewMember: name, skills: found.success ? found.data.skills.filter(skill => isJob(skill.name)).map(skill => ({ name: skill.name, does: firstSentence(skill.description ?? '') })) : 'notRead' }
                }),
            )),
        )
    return read
}

// The Personal templates that bring somebody who is not here, with what they can do.
export const notHereYet = (templates: OrganizationTemplate[], here: ReadonlySet<string>) =>
    templates
        .filter(template => template.coworkers.length === 1 && !here.has(template.coworkers[0]!.name.trim().toLowerCase()))
        .map(template => ({ templateId: template.id, template: template.name, crewMember: template.coworkers[0]!.name, skills: homeUseCases(template.name, template.coworkers[0]!.name).map(({ name, description }) => ({ name, does: description })) }))
        .filter(({ skills }) => skills.length > 0)

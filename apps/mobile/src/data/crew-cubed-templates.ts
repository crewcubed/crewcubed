// [CREW-CUBED] The template library on the phone (docs/crew-cubed/phone-template-library.md).
// The hub's library is read by the web through server actions the phone cannot call, and Crew Cubed
// does not run the hub, so the phone reads the same `templates` rows through its own Supabase session:
// the "members read listed templates" policy hands a signed-in person Rerun's listed templates.
import { TEMPLATE_CATEGORIES, templateAgentSchema, templateConnectorSchema, type TemplateAgent, type TemplateCategory, type TemplateConnector } from '@rerun/contracts'

import { selectMany } from '@rerun/db/helpers'

import { supabase } from '@/auth/supabase'

export type PhoneTemplate = {
    id: string
    slug: string
    title: string
    tagline: string
    longDescription: string
    category: TemplateCategory
    tags: string[]
    setupMinutes: number
    featured: boolean
    agents: TemplateAgent[]
    connectors: TemplateConnector[]
    publishedAt: string | null
}

const TEMPLATE_COLUMNS = ['id', 'slug', 'title', 'tagline', 'long_description', 'category', 'tags', 'setup_minutes', 'featured', 'agents', 'connectors', 'published_at'] as const

// One entry the schema refuses drops alone, rather than emptying its whole template.
function itemsOf<T>(value: unknown, schema: { safeParse: (item: unknown) => { success: true; data: T } | { success: false } }): T[] {
    if (!Array.isArray(value)) return []
    return value.flatMap(item => {
        const parsed = schema.safeParse(item)
        return parsed.success ? [parsed.data] : []
    })
}

export type TemplateRow = {
    id: string
    slug: string
    title: string
    tagline: string | null
    long_description: string | null
    category: string
    tags: string[] | null
    setup_minutes: number | null
    featured: boolean | null
    agents: unknown
    connectors: unknown
    published_at: string | null
}

const categoryOf = (value: string): TemplateCategory => ((TEMPLATE_CATEGORIES as readonly string[]).includes(value) ? (value as TemplateCategory) : 'other')

export function toPhoneTemplates(rows: readonly TemplateRow[]): PhoneTemplate[] {
    return rows
        .map(row => ({
            id: row.id,
            slug: row.slug,
            title: row.title,
            tagline: row.tagline ?? '',
            longDescription: row.long_description ?? '',
            category: categoryOf(row.category),
            tags: row.tags ?? [],
            setupMinutes: row.setup_minutes ?? 0,
            featured: !!row.featured,
            agents: itemsOf<TemplateAgent>(row.agents, templateAgentSchema),
            connectors: itemsOf<TemplateConnector>(row.connectors, templateConnectorSchema),
            publishedAt: row.published_at,
        }))
        .sort((a, b) => Number(b.featured) - Number(a.featured))
}

export async function fetchPhoneTemplates(): Promise<PhoneTemplate[]> {
    const { data, error } = await selectMany(supabase, 'templates', TEMPLATE_COLUMNS, { status: 'published', show_in_library: true }, { column: 'published_at', ascending: false })
    if (error) throw new Error(error.message)
    return toPhoneTemplates(data ?? [])
}

// As the web's library headline: one agent reads under its own name, several under the title.
export function templateHeadline(template: Pick<PhoneTemplate, 'title' | 'tagline' | 'agents'>): { headline: string; subline: string } {
    const [only, ...others] = template.agents
    if (only && others.length === 0) return { headline: only.name, subline: template.title }
    if (only) return { headline: template.title, subline: template.agents.map(agent => agent.name).join(', ') }
    return { headline: template.title, subline: template.tagline }
}

const includes = (fields: readonly string[], query: string) => {
    const q = query.trim().toLowerCase()
    return !q || fields.some(field => field.toLowerCase().includes(q))
}

export function matchesTemplate(template: PhoneTemplate, query: string): boolean {
    return includes([template.title, template.tagline, ...template.agents.map(agent => agent.name), ...template.connectors.map(connector => connector.name), ...template.tags], query)
}

export function categoriesIn(templates: readonly PhoneTemplate[]): TemplateCategory[] {
    return TEMPLATE_CATEGORIES.map(category => ({ category, count: templates.filter(t => t.category === category).length }))
        .filter(row => row.count > 0)
        .sort((a, b) => Number(a.category === 'other') - Number(b.category === 'other') || b.count - a.count)
        .map(row => row.category)
}

export type CrewMember = { key: string; agent: TemplateAgent; template: PhoneTemplate; connectors: TemplateConnector[] }

export const agentConnectors = (template: PhoneTemplate, agent: TemplateAgent) => template.connectors.filter(connector => agent.connectorSlugs.includes(connector.slug))

// Every coworker of the library, each with the template it comes from.
export function crewMembersOf(templates: readonly PhoneTemplate[]): CrewMember[] {
    return templates.flatMap(template => template.agents.map(agent => ({ key: `${template.slug}:${agent.key}`, agent, template, connectors: agentConnectors(template, agent) })))
}

export function matchesCrewMember(member: CrewMember, query: string): boolean {
    return includes([member.agent.name, member.agent.role, member.agent.description, member.template.title, ...member.connectors.map(connector => connector.name)], query)
}

// The use cases below follow the web's library (apps/ui/lib/templates/use-cases.ts), which the phone
// cannot import: one task a coworker's skill knows how to do.
export type UseCase = { id: string; name: string; summary: string; agent: TemplateAgent; template: PhoneTemplate; connectors: TemplateConnector[] }

const capitalize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : value)

function caseNameOf(skillName: string): string {
    return /^[a-z0-9]+(-[a-z0-9]+)+$/.test(skillName) ? capitalize(skillName.replaceAll('-', ' ')) : skillName
}

export function caseSummaryOf(description: string): string {
    const [first = ''] = description.trim().split(/(?<=[.!?])\s/)
    const task = first.replace(/[,;]? and (for [^,;.]+ )?on the (daily|weekly|monthly|quarterly|yearly)\b[^.]*/i, '')
    const asked = task.replace(/^use when(ever)? asked (to |for |about )?/i, '')
    if (asked === task) return capitalize(task.replace(/^use (?=when|(?:after|for)\b)/i, ''))
    return capitalize(/^use when(ever)? asked to /i.test(task) ? asked.replace(/(,? or) to /g, '$1 ') : asked)
}

export function useCasesOf(template: PhoneTemplate): UseCase[][] {
    return template.agents.map(agent => {
        const connectors = agentConnectors(template, agent)
        return agent.skills.map((skill, index) => ({ id: `${template.slug}:${agent.key}:${index}`, name: caseNameOf(skill.name), summary: caseSummaryOf(skill.description), agent, template, connectors }))
    })
}

// One use case of each coworker, then the second of each: six in a row from one would hide how wide the list is.
export function findUseCases(templates: readonly PhoneTemplate[], query: string): UseCase[] {
    const groups = templates.flatMap(useCasesOf).map(group => group.filter(useCase => includes([useCase.name, useCase.summary, useCase.agent.name, ...useCase.connectors.map(connector => connector.name)], query)))
    const deepest = Math.max(0, ...groups.map(group => group.length))
    return Array.from({ length: deepest }, (_, index) => groups.flatMap(group => group[index] ?? [])).flat()
}

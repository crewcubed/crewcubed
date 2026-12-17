// [CREW-CUBED] The template library on the phone (docs/crew-cubed/phone-template-library.md).
// The hub's library is read by the web through server actions the phone cannot call, and Crew Cubed
// does not run the hub, so the phone reads the same `templates` rows through its own Supabase session,
// scoped by the web's rule (`templateLibraryScope`, shared through @rerun/contracts).
import { LIBRARY_COPIES, TEMPLATE_CATEGORIES, templateAgentSchema, templateConnectorSchema, templateLibraryRows, templateLibraryScope, type TemplateAgent, type TemplateCategory, type TemplateConnector, type TemplateLibraryScope } from '@rerun/contracts'

import { selectMany, selectMaybeSingle } from '@rerun/db/helpers'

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

const REACH_COLUMNS = ['organization_id', 'organization_reach', 'organization_workspace_ids'] as const

export type TemplateViewer = { workspaceId: number; userId: string; rerunTemplatesFeature?: boolean | null }

// As the web's `libraryScopeOf`, from what the phone's session may read: the workspace's organization
// and the person's own membership. `organization_members` is closed to every session, so a member of the
// organization counts as its team only where the hub marked them staff of this workspace.
export async function fetchTemplateScope(viewer: TemplateViewer): Promise<TemplateLibraryScope> {
    const [workspace, membership] = await Promise.all([
        selectMaybeSingle(supabase, 'workspaces', ['organization_id'] as const, { id: viewer.workspaceId }),
        selectMaybeSingle(supabase, 'workspace_members', ['organization_staff'] as const, { workspace_id: viewer.workspaceId, user_id: viewer.userId }),
    ])
    if (workspace.error) throw new Error(workspace.error.message)
    return templateLibraryScope({ workspaceId: viewer.workspaceId, organizationId: workspace.data?.organization_id ?? null, organizationStaff: !!membership.data?.organization_staff, rerunTemplatesFeature: viewer.rerunTemplatesFeature })
}

// The organization's own templates. The hub's policies keep every one of them from a signed-in session
// (both template policies require `organization_id is null`, and the reach columns are not granted), so
// today this read is refused and the library holds Rerun's templates only; the refusal is not the
// library failing. Once the hub serves them, they show first, as on the web.
async function fetchOrganizationRows(scope: TemplateLibraryScope) {
    if (!scope.organizationId) return []
    const { data, error } = await selectMany(supabase, 'templates', [...TEMPLATE_COLUMNS, ...REACH_COLUMNS], { organization_id: scope.organizationId, status: ['published', 'unlisted'] }, { column: 'title' })
    if (error) console.warn('[templates] organization templates are not readable from the phone', error.message)
    return data ?? []
}

async function fetchRerunRows(scope: TemplateLibraryScope) {
    if (!scope.rerunTemplates) return []
    // A template we copied that Rerun keeps out of its library (the E-Commerce AI Agents Starter Pack) is read
    // by its slug, so its page, which offers our copy (docs/crew-cubed/own-library.md), is listed too.
    const [listed, unlisted] = await Promise.all([
        selectMany(supabase, 'templates', TEMPLATE_COLUMNS, { status: 'published', show_in_library: true, organization_id: { isNull: true } }, { column: 'published_at', ascending: false }),
        selectMany(supabase, 'templates', TEMPLATE_COLUMNS, { status: 'published', show_in_library: false, organization_id: { isNull: true }, slug: Object.values(LIBRARY_COPIES) }, { column: 'published_at', ascending: false }),
    ])
    if (listed.error) throw new Error(listed.error.message)
    if (unlisted.error) console.warn('[templates] unlisted library templates are not readable from the phone', unlisted.error.message)
    return [...(listed.data ?? []), ...(unlisted.data ?? [])].map(row => ({ ...row, organization_id: null, organization_reach: null, organization_workspace_ids: [] }))
}

export async function fetchPhoneTemplates(viewer: TemplateViewer): Promise<{ scope: TemplateLibraryScope; templates: PhoneTemplate[] }> {
    const scope = await fetchTemplateScope(viewer)
    const [organization, rerun] = await Promise.all([fetchOrganizationRows(scope), fetchRerunRows(scope)])
    return { scope, templates: toPhoneTemplates(templateLibraryRows(scope, organization, rerun)) }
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

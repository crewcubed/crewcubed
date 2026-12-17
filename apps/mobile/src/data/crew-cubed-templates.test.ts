import { selectMany, selectMaybeSingle } from '@rerun/db/helpers'

import { fetchPhoneTemplates, categoriesIn, crewMembersOf, findUseCases, matchesCrewMember, matchesTemplate, templateHeadline, toPhoneTemplates, caseSummaryOf, type TemplateRow } from './crew-cubed-templates'

jest.mock('@/auth/supabase', () => ({ supabase: {} }))
jest.mock('@rerun/db/helpers', () => ({ selectMany: jest.fn(), selectMaybeSingle: jest.fn() }))

const agent = (key: string, name: string, extra: Record<string, unknown> = {}) => ({ key, name, role: `${name} role`, connectorSlugs: [], skills: [], ...extra })

const row = (slug: string, extra: Partial<TemplateRow> = {}): TemplateRow => ({
    id: slug,
    slug,
    title: `${slug} title`,
    tagline: null,
    long_description: null,
    category: 'sales',
    tags: null,
    setup_minutes: 5,
    featured: false,
    agents: [],
    connectors: [],
    published_at: null,
    ...extra,
})

describe('toPhoneTemplates', () => {
    it('keeps the good agents and connectors of a template and drops the broken ones', () => {
        const [template] = toPhoneTemplates([row('lead-scout', { agents: [agent('scout', 'Scout'), { name: '' }], connectors: [{ slug: 'gmail', name: 'Gmail', icon: null }, { slug: 'Bad Slug' }] })])
        expect(template.agents.map(a => a.name)).toEqual(['Scout'])
        expect(template.connectors.map(c => c.slug)).toEqual(['gmail'])
    })

    it('reads an unknown category as other and puts featured templates first', () => {
        const templates = toPhoneTemplates([row('a', { category: 'space' }), row('b', { featured: true })])
        expect(templates.map(t => t.slug)).toEqual(['b', 'a'])
        expect(templates[1].category).toBe('other')
    })

    it('survives columns that are not lists', () => {
        const [template] = toPhoneTemplates([row('a', { agents: 'nope', connectors: null })])
        expect(template.agents).toEqual([])
        expect(template.connectors).toEqual([])
    })
})

describe('the library lists', () => {
    const templates = toPhoneTemplates([
        row('bookkeeper', {
            title: 'Bookkeeper',
            category: 'productivity',
            agents: [agent('leo', 'Leo', { connectorSlugs: ['xero'], skills: [{ name: 'chase-invoices', description: 'Use when asked to chase an unpaid invoice. Then log it.' }] })],
            connectors: [{ slug: 'xero', name: 'Xero', icon: null }],
        }),
        row('sales-team', { title: 'Sales Team', agents: [agent('scout', 'Scout', { skills: [{ name: 'Find leads', description: '' }, { name: 'Score leads', description: '' }] }), agent('closer', 'Closer', { skills: [{ name: 'Book calls', description: '' }] })] }),
    ])

    it('names one agent by its own name, a crew by its title', () => {
        expect(templateHeadline(templates[0])).toEqual({ headline: 'Leo', subline: 'Bookkeeper' })
        expect(templateHeadline(templates[1])).toEqual({ headline: 'Sales Team', subline: 'Scout, Closer' })
    })

    it('finds a template by a tool or a coworker name', () => {
        expect(templates.filter(t => matchesTemplate(t, 'xero')).map(t => t.slug)).toEqual(['bookkeeper'])
        expect(templates.filter(t => matchesTemplate(t, 'closer')).map(t => t.slug)).toEqual(['sales-team'])
    })

    it('lists every Crew Member with its own tools', () => {
        const members = crewMembersOf(templates)
        expect(members.map(m => m.agent.name)).toEqual(['Leo', 'Scout', 'Closer'])
        expect(members[0].connectors.map(c => c.name)).toEqual(['Xero'])
        expect(members.filter(m => matchesCrewMember(m, 'sales team')).map(m => m.agent.name)).toEqual(['Scout', 'Closer'])
    })

    it('interleaves the use cases of each coworker and names a folder-named skill', () => {
        expect(findUseCases(templates, '').map(u => u.name)).toEqual(['Chase invoices', 'Find leads', 'Book calls', 'Score leads'])
        expect(findUseCases(templates, 'score').map(u => u.name)).toEqual(['Score leads'])
    })

    it('orders the categories by size', () => {
        expect(categoriesIn(templates)).toEqual(['sales', 'productivity'])
    })
})

describe('caseSummaryOf', () => {
    it('keeps what the skill does, without when to use it', () => {
        expect(caseSummaryOf('Use when asked to chase an unpaid invoice. Then log it.')).toBe('Chase an unpaid invoice.')
    })
})

describe('fetchPhoneTemplates: the web library scope on the phone', () => {
    type Reads = { organizationId: string | null; staff?: boolean; organizationRows?: unknown[]; organizationRefused?: boolean }
    function serve({ organizationId, staff = false, organizationRows = [], organizationRefused = false }: Reads) {
        jest.mocked(selectMaybeSingle).mockImplementation((async (_client: unknown, table: string) => (table === 'workspaces' ? { data: { organization_id: organizationId }, error: null } : { data: { organization_staff: staff }, error: null })) as never)
        jest.mocked(selectMany).mockImplementation((async (_client: unknown, _table: string, _columns: unknown, filters: Record<string, unknown>) => {
            if (typeof filters.organization_id === 'string') return organizationRefused ? { data: null, error: { message: 'permission denied for column organization_reach' } } : { data: organizationRows, error: null }
            if (Array.isArray(filters.slug)) return { data: [row('unlisted-copied')], error: null }
            return { data: [row('rerun-new'), row('rerun-old')], error: null }
        }) as never)
    }
    const viewer = { workspaceId: 5, userId: 'u1' }
    const ofOrg = (slug: string, reach: string, ids: number[] = []) => ({ ...row(slug), organization_id: 'org-1', organization_reach: reach, organization_workspace_ids: ids })

    beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}))
    afterEach(() => jest.mocked(console.warn).mockRestore())

    it("lists Rerun's templates for a workspace without an organization", async () => {
        serve({ organizationId: null })
        const { scope, templates } = await fetchPhoneTemplates(viewer)
        expect(scope.rerunTemplates).toBe(true)
        expect(templates.map(t => t.slug)).toEqual(['rerun-new', 'rerun-old', 'unlisted-copied'])
        expect(selectMany).toHaveBeenCalledTimes(2)
    })

    it("lists the organization's templates that reach the workspace first, then Rerun's", async () => {
        serve({ organizationId: 'org-1', organizationRows: [ofOrg('ours', 'chosen', [5]), ofOrg('team-only', 'internal')] })
        const { templates } = await fetchPhoneTemplates(viewer)
        expect(templates.map(t => t.slug)).toEqual(['ours', 'rerun-new', 'rerun-old', 'unlisted-copied'])
    })

    it("gives staff Rerun's templates and every template of the organization, even with Rerun's switched off", async () => {
        serve({ organizationId: 'org-1', staff: true, organizationRows: [ofOrg('team-only', 'internal')] })
        const { templates } = await fetchPhoneTemplates({ ...viewer, rerunTemplatesFeature: false })
        expect(templates.map(t => t.slug)).toEqual(['team-only', 'rerun-new', 'rerun-old', 'unlisted-copied'])
    })

    it("leaves Rerun's templates out for a client whose organization switched them off", async () => {
        serve({ organizationId: 'org-1', organizationRows: [ofOrg('ours', 'all')] })
        const { templates } = await fetchPhoneTemplates({ ...viewer, rerunTemplatesFeature: false })
        expect(templates.map(t => t.slug)).toEqual(['ours'])
    })

    it("still lists Rerun's templates when the hub refuses the organization's to the phone", async () => {
        serve({ organizationId: 'org-1', organizationRefused: true })
        const { templates } = await fetchPhoneTemplates(viewer)
        expect(templates.map(t => t.slug)).toEqual(['rerun-new', 'rerun-old', 'unlisted-copied'])
    })
})

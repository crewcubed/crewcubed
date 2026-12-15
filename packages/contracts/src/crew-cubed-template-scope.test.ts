import { describe, expect, it } from 'vitest'
import { isInTemplateLibraryScope, templateLibraryRows, templateLibraryScope, templateReachesScope, type TemplateReachRow } from './crew-cubed-template-scope.js'

const ORG = 'org-1'
const rerun = (slug: string) => ({ slug, organization_id: null, organization_reach: null, organization_workspace_ids: [] })
const ofOrg = (slug: string, reach: string, ids: number[] = [], organization = ORG) => ({ slug, organization_id: organization, organization_reach: reach, organization_workspace_ids: ids })

describe('templateLibraryScope', () => {
    it("gives a workspace with no organization Rerun's templates, whatever the feature says", () => {
        expect(templateLibraryScope({ workspaceId: 1, organizationId: null, organizationStaff: true, rerunTemplatesFeature: false })).toEqual({ workspaceId: 1, organizationId: null, organizationStaff: false, rerunTemplates: true })
    })

    it("gives the organization's team Rerun's templates even where they are switched off", () => {
        expect(templateLibraryScope({ workspaceId: 1, organizationId: ORG, organizationStaff: true, rerunTemplatesFeature: false }).rerunTemplates).toBe(true)
    })

    it("follows the feature for a client of an organization, absent meaning on", () => {
        expect(templateLibraryScope({ workspaceId: 1, organizationId: ORG, organizationStaff: false, rerunTemplatesFeature: false }).rerunTemplates).toBe(false)
        expect(templateLibraryScope({ workspaceId: 1, organizationId: ORG, organizationStaff: false }).rerunTemplates).toBe(true)
    })
})

describe('templateReachesScope', () => {
    const client = { workspaceId: 5, organizationId: ORG, organizationStaff: false }
    it.each<[string, TemplateReachRow, boolean]>([
        ["Rerun's", rerun('a'), true],
        ['another organization', ofOrg('b', 'all', [], 'org-2'), false],
        ['offered to all', ofOrg('c', 'all'), true],
        ['chosen for this workspace', ofOrg('d', 'chosen', [5]), true],
        ['chosen for others', ofOrg('e', 'chosen', [6]), false],
        ['internal', ofOrg('f', 'internal'), false],
    ])('a client sees a template %s: %s', (_label, row, expected) => {
        expect(templateReachesScope(row, client)).toBe(expected)
    })

    it("lets the team see every template of its organization, internal included, and none of another's", () => {
        const team = { ...client, organizationStaff: true }
        expect(templateReachesScope(ofOrg('f', 'internal'), team)).toBe(true)
        expect(templateReachesScope(ofOrg('b', 'all', [], 'org-2'), team)).toBe(false)
    })
})

describe('templateLibraryRows', () => {
    it("lists the organization's reachable templates first, then Rerun's when the scope allows them", () => {
        const scope = templateLibraryScope({ workspaceId: 5, organizationId: ORG, organizationStaff: false })
        const rows = templateLibraryRows(scope, [ofOrg('mine', 'all'), ofOrg('hidden', 'internal')], [rerun('new'), rerun('old')])
        expect(rows.map(row => row.slug)).toEqual(['mine', 'new', 'old'])
        expect(isInTemplateLibraryScope(rerun('x'), scope)).toBe(true)
    })

    it("drops Rerun's templates where the organization switched them off", () => {
        const scope = templateLibraryScope({ workspaceId: 5, organizationId: ORG, organizationStaff: false, rerunTemplatesFeature: false })
        expect(templateLibraryRows(scope, [ofOrg('mine', 'chosen', [5])], [rerun('new')]).map(row => row.slug)).toEqual(['mine'])
        expect(isInTemplateLibraryScope(rerun('x'), scope)).toBe(false)
    })
})

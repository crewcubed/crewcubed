// [CREW-CUBED] Template library scope. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's copy of the web's library rule (apps/ui/lib/templates/library-scope.ts and
// organization-reach.ts, docs/crew-cubed/phone-template-library.md). Rerun's files stay as they are, so
// a sync keeps merging cleanly; apps/ui/lib/templates/crew-cubed-template-scope.test.ts holds the two
// to the same answers.

export type TemplateReachRow = { organization_id: string | null; organization_reach: string | null; organization_workspace_ids: readonly number[] | null }

export type TemplateLibraryScope = { workspaceId: number; organizationId: string | null; organizationStaff: boolean; rerunTemplates: boolean }

// `organizationStaff`: staff in a client's workspace, or a member of the organization in one of its own.
// `rerunTemplatesFeature`: what the organization left the workspace (`features.rerunTemplates`), absent = on.
export function templateLibraryScope(viewer: { workspaceId: number; organizationId: string | null; organizationStaff: boolean; rerunTemplatesFeature?: boolean | null }): TemplateLibraryScope {
    const organizationStaff = !!viewer.organizationId && viewer.organizationStaff
    const rerunTemplates = !viewer.organizationId || organizationStaff || viewer.rerunTemplatesFeature !== false
    return { workspaceId: viewer.workspaceId, organizationId: viewer.organizationId, organizationStaff, rerunTemplates }
}

// A template of Rerun reaches everyone; an organization's never leaves it, and inside it only reaches
// the workspaces it is offered to (`all`, or `chosen` ones), the team seeing all of them.
export function templateReachesScope(row: TemplateReachRow, scope: Pick<TemplateLibraryScope, 'workspaceId' | 'organizationId' | 'organizationStaff'>): boolean {
    if (!row.organization_id) return true
    if (row.organization_id !== scope.organizationId) return false
    if (scope.organizationStaff) return true
    if (row.organization_reach === 'all') return true
    return row.organization_reach === 'chosen' && (row.organization_workspace_ids ?? []).includes(scope.workspaceId)
}

export function isInTemplateLibraryScope(row: TemplateReachRow, scope: TemplateLibraryScope): boolean {
    return row.organization_id ? templateReachesScope(row, scope) : scope.rerunTemplates
}

// The library in the web's order: the organization's templates it reaches first, then Rerun's (already
// newest first), each kept only when the scope allows it.
export function templateLibraryRows<T extends TemplateReachRow>(scope: TemplateLibraryScope, organizationRows: readonly T[], rerunRows: readonly T[]): T[] {
    return [...organizationRows.filter(row => !!row.organization_id && templateReachesScope(row, scope)), ...(scope.rerunTemplates ? rerunRows.filter(row => !row.organization_id) : [])]
}

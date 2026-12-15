// [CREW-CUBED] The phone's copy of the library rule (packages/contracts crew-cubed-template-scope.ts) gives
// the web's answers, so a Rerun change to organization-reach.ts that the copy misses fails here.
import { templateReachesScope } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'

import { templateReaches, type OrganizationReachRow } from './organization-reach'

const rows: OrganizationReachRow[] = [
    { organization_id: null, organization_reach: null, organization_workspace_ids: [] },
    { organization_id: 'org-1', organization_reach: 'all', organization_workspace_ids: [] },
    { organization_id: 'org-1', organization_reach: 'chosen', organization_workspace_ids: [5] },
    { organization_id: 'org-1', organization_reach: 'chosen', organization_workspace_ids: [6] },
    { organization_id: 'org-1', organization_reach: 'chosen', organization_workspace_ids: [] },
    { organization_id: 'org-1', organization_reach: 'internal', organization_workspace_ids: [5] },
    { organization_id: 'org-2', organization_reach: 'all', organization_workspace_ids: [5] },
]
const viewers = [
    { workspaceId: 5, organizationId: 'org-1', organizationStaff: false },
    { workspaceId: 5, organizationId: 'org-1', organizationStaff: true },
    { workspaceId: 6, organizationId: 'org-1', organizationStaff: false },
    { workspaceId: 5, organizationId: null, organizationStaff: false },
]

describe("the phone's template reach", () => {
    it('matches the web on every row and viewer', () => {
        for (const row of rows) for (const viewer of viewers) expect([row, viewer, templateReachesScope(row, viewer)]).toEqual([row, viewer, templateReaches(row, viewer)])
    })
})

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The desktop list and the cards, from the model's groups (hqListGroups): Chief's Office, the Executive
// Suite, one group per Dept. in building order, then "No Dept.". Chief's own Dept. is called Chief's
// Office wherever Crew Cubed writes the words; its name on the hub is kept for the steps that send the
// customer to the main app. Pure, so it is tested in Node.

import { hqChief, hqListGroups, type HqListGroupKind } from '@rerun/contracts'
import type { BlocksStrings } from '../../../../shared/crew-blocks/strings'
import { CHIEF_ID, type Snapshot, type StatusLook } from '../../../../shared/crew-blocks/types'
import { hqInputFrom } from './adapt'

// `chief`: our Chief or Rerun's Chief of Staff, who wears the gold star.
export type ListAgent = { id: string; name: string; status: StatusLook; picture: string | null; boxLabel: string; createdOrder: number; chief: boolean }

// `deptId`: the Dept. its menu acts on, null for a group that is no Dept.
export type ListBuilding = { key: string; kind: HqListGroupKind; label: string; deptId: string | null; agents: ListAgent[] }

// `label` is what Crew HQ shows; `hubName` what the main app's list shows.
export type ListDept = { label: string; hubName: string }

export type HqList = { buildings: ListBuilding[]; agents: ReadonlyMap<string, ListAgent>; depts: ReadonlyMap<string, ListDept> }

export function hqListFrom(snapshot: Snapshot | null, strings: BlocksStrings, chiefPicture: string): HqList {
    const input = hqInputFrom(snapshot)
    const groups = hqListGroups(input)
    const chiefId = hqChief(input)?.id ?? null
    const chiefDeptId = groups.find((group) => group.kind === 'chiefs-office')?.deptId ?? null
    const depts = new Map<string, ListDept>(
        input.depts.map((dept) => {
            const hubName = dept.name?.trim() || strings.unnamedBox
            return [dept.id, { label: dept.id === chiefDeptId ? strings.chiefsOffice : hubName, hubName }]
        }),
    )
    const agents = new Map<string, ListAgent>()
    if (input.chiefOfStaff) agents.set(CHIEF_ID, { id: CHIEF_ID, name: strings.chief, status: input.chiefOfStaff.status, picture: chiefPicture, boxLabel: strings.chiefsOffice, createdOrder: -1, chief: true })
    for (const agent of snapshot?.agents ?? []) {
        agents.set(agent.id, { id: agent.id, name: agent.name, status: agent.status, picture: agent.pictureUrl, boxLabel: depts.get(agent.boxId)?.label ?? strings.noDept, createdOrder: agent.createdOrder, chief: agent.id === chiefId })
    }
    const hubNameOf = (deptId: string | null) => depts.get(deptId ?? '')?.hubName ?? strings.unnamedBox
    const labelOf = (kind: HqListGroupKind, deptId: string | null) =>
        kind === 'chiefs-office' ? strings.chiefsOffice : kind === 'executive' ? (input.setId === 'mansion' ? hubNameOf(deptId) : strings.executiveSuite) : kind === 'no-dept' ? strings.noDept : (depts.get(deptId ?? '')?.label ?? strings.unnamedBox)
    const buildings = groups.map((group): ListBuilding => ({
        key: group.kind === 'dept' ? `dept-${group.deptId}` : group.kind,
        kind: group.kind,
        label: labelOf(group.kind, group.deptId),
        deptId: group.deptId,
        agents: group.memberIds.map((id) => agents.get(id)).filter((agent): agent is ListAgent => !!agent),
    }))
    return { buildings, agents, depts }
}

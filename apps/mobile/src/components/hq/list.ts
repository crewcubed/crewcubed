// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's Crew HQ list, as the desktop's HQ/list.ts: the model's groups (Chief's Office, the
// Executive Suite, one per Dept. in building order, "No Dept.") with the Dept. words Crew HQ shows.
// Chief's own Dept. reads "Chief's Office"; its hub name is kept for the Chief of Staff's instructions.
// Pure, so it is tested without a screen.

import { HQ_CHIEF_OF_STAFF_ID, hqChief, hqChiefDept, hqListGroups, type Box, type HqInput, type HqListEntry, type HqListGroupKind } from '@rerun/contracts'

import { hqInputFrom, type HqBoard } from './adapt'

export type HqListWords = { chiefsOffice: string; executiveSuite: string; noDept: string; untitledDept: string; chiefOfStaff: string }

export type HqListAgent = HqListEntry & { id: string }

// `deptId`: the Dept. its actions act on, null for a group that is no Dept.
export type HqListSection = { key: string; kind: HqListGroupKind; label: string; deptId: string | null; agents: HqListAgent[] }

// `label`: what Crew HQ shows; `hubName`: the name on the hub.
export type HqDeptWords = { label: string; hubName: string }

export type HqPhoneList = { sections: HqListSection[]; agents: ReadonlyMap<string, HqListAgent>; depts: ReadonlyMap<string, HqDeptWords> }

export function hqDeptWords(input: Pick<HqInput, 'members' | 'depts' | 'chiefOfStaff'>, words: Pick<HqListWords, 'chiefsOffice' | 'untitledDept'>): Map<string, HqDeptWords> {
    const chiefDeptId = hqChiefDept(input, hqChief(input))
    return new Map(
        input.depts.map(dept => {
            const hubName = dept.name?.trim() || words.untitledDept
            return [dept.id, { label: dept.id === chiefDeptId ? words.chiefsOffice : hubName, hubName }]
        })
    )
}

export function hqPhoneListFrom(input: HqInput, words: HqListWords): HqPhoneList {
    const depts = hqDeptWords(input, words)
    const agents = new Map<string, HqListAgent>()
    if (input.chiefOfStaff) agents.set(HQ_CHIEF_OF_STAFF_ID, { id: HQ_CHIEF_OF_STAFF_ID, name: words.chiefOfStaff, status: input.chiefOfStaff.status, boxLabel: words.chiefsOffice, createdOrder: -1 })
    for (const member of input.members) agents.set(member.id, { id: member.id, name: member.name, status: member.status, boxLabel: (member.deptId && depts.get(member.deptId)?.label) || words.noDept, createdOrder: member.order })
    const hubNameOf = (deptId: string | null) => depts.get(deptId ?? '')?.hubName ?? words.untitledDept
    const labelOf = (kind: HqListGroupKind, deptId: string | null) =>
        kind === 'chiefs-office' ? words.chiefsOffice : kind === 'executive' ? (input.setId === 'mansion' ? hubNameOf(deptId) : words.executiveSuite) : kind === 'no-dept' ? words.noDept : (depts.get(deptId ?? '')?.label ?? words.untitledDept)
    const sections = hqListGroups(input).map(
        (group): HqListSection => ({
            key: group.kind === 'dept' ? `dept-${group.deptId}` : group.kind,
            kind: group.kind,
            label: labelOf(group.kind, group.deptId),
            deptId: group.deptId,
            agents: group.memberIds.map(id => agents.get(id)).filter((agent): agent is HqListAgent => !!agent),
        })
    )
    return { sections, agents, depts }
}

// Home's Dept. sections with Chief's own Dept. called "Chief's Office" (answer 3); the hub keeps its name.
export function withChiefsOffice(boxes: readonly Box[], coworkers: HqBoard['coworkers'], chiefOfStaff: boolean, chiefsOffice: string): Box[] {
    const input = hqInputFrom({ workspaceName: null, coworkers, boxes, chiefOfStaff: chiefOfStaff ? { running: false } : null, healthy: true })
    const chiefDeptId = hqChiefDept(input, hqChief(input))
    return boxes.map(box => (box.id === chiefDeptId ? { ...box, name: chiefsOffice } : box))
}

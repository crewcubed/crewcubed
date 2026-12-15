import { HQ_CHIEF_OF_STAFF_ID } from '@rerun/contracts'

import { hqInputFrom } from './adapt'
import { deptWebAppQuery } from './deptActions'
import { hqFixture } from './fixture'
import { hqPhoneListFrom, withChiefsOffice } from './list'

const words = { chiefsOffice: "Chief's Office", executiveSuite: 'Executive Suite', noDept: 'No Dept.', untitledDept: 'Untitled Dept.', chiefOfStaff: 'Chief of Staff' }

// Four Depts., the last named "Crew HQ" (Chief's own when the Chief of Staff runs the crew), and one
// Crew Member whose Dept. is not on the board.
function board(chiefOfStaff: boolean) {
    const { boxes, coworkers } = hqFixture(4, 9)
    boxes[3] = { ...boxes[3], name: 'Crew HQ' }
    coworkers[8] = { ...coworkers[8], spaceId: 'gone' }
    return { boxes, coworkers, chiefOfStaff }
}

describe('Crew HQ list on the phone', () => {
    it("groups Chief's Office, the Executive Suite, each Dept. and No Dept., with Chief's Dept. named Chief's Office", () => {
        const { boxes, coworkers } = board(true)
        const list = hqPhoneListFrom(hqInputFrom({ workspaceName: 'Acme', boxes, coworkers, chiefOfStaff: { running: false }, healthy: true }), words)
        expect(list.sections.map(section => [section.kind, section.label])).toEqual([
            ['chiefs-office', "Chief's Office"],
            ['executive', 'Executive Suite'],
            ['dept', 'Sales'],
            ['dept', 'Support'],
            ['dept', 'Untitled Dept.'],
            ['no-dept', 'No Dept.'],
        ])
        expect(list.agents.get(HQ_CHIEF_OF_STAFF_ID)).toMatchObject({ name: 'Chief of Staff', boxLabel: "Chief's Office" })
        expect(list.agents.get('agent-3')?.boxLabel).toBe("Chief's Office")
        expect(list.agents.get('agent-8')?.boxLabel).toBe('No Dept.')
        expect(list.depts.get('box-3')).toEqual({ label: "Chief's Office", hubName: 'Crew HQ' })
    })

    it("renames Chief's Dept. in Home's sections only", () => {
        const { boxes, coworkers } = board(true)
        const named = withChiefsOffice(boxes, coworkers, true, "Chief's Office")
        expect(named.map(box => box.name)).toEqual(['Sales', 'Support', null, "Chief's Office"])
        expect(boxes[3].name).toBe('Crew HQ')
    })

    it('opens the web app at a Dept. through one of its Crew Members, else at its start', () => {
        const members = [
            { id: 'a', deptId: 'd1' },
            { id: 'b', deptId: 'd2' },
            { id: 'c', deptId: 'd2' },
        ]
        expect(deptWebAppQuery('d2', members)).toEqual({ agent: 'b' })
        expect(deptWebAppQuery('empty', members)).toEqual({})
        expect(deptWebAppQuery(null, members)).toEqual({})
    })
})

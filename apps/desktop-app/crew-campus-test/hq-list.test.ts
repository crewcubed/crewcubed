import { describe, expect, it } from 'vitest'
import { hqListFrom } from '../src/renderer/src/crew-blocks/hq/list'
import { blocksStrings } from '../src/shared/crew-blocks/strings'
import { CHIEF_ID, type Snapshot, type SnapshotAgent } from '../src/shared/crew-blocks/types'

const strings = blocksStrings('en')
const agent = (id: string, boxId: string, createdOrder: number, extra: Partial<SnapshotAgent> = {}): SnapshotAgent => ({ id, name: id.toUpperCase(), boxId, createdOrder, status: 'idle', disabled: false, pictureUrl: null, pictureTile: null, pictureKind: 'buddy', cube: null, templateId: null, look: null, ...extra })
const snap = (agents: SnapshotAgent[], boxes = [{ id: 'b', name: 'Sales', createdAt: '2026-01-01' }], chief: Snapshot['chief'] = { agentId: CHIEF_ID, status: 'working' }): Snapshot => ({ workspaceId: '7', workspaceName: null, boxes, agents, chief, pending: 0, fetchedAt: '', note: null })
const groups = (list: ReturnType<typeof hqListFrom>) => list.buildings.map((building) => [building.label, building.agents.map((agent) => agent.id)])

describe('hqListFrom', () => {
    it("lists Chief's Office with the Chief of Staff, then each Dept. in creation order, empty ones included", () => {
        const list = hqListFrom(snap([agent('a', 'b', 0), agent('c', 'b', 1)], [{ id: 'b', name: 'Sales', createdAt: '1' }, { id: 'e', name: '', createdAt: '2' }]), strings, 'chief.png')
        expect(groups(list)).toEqual([
            [strings.chiefsOffice, [CHIEF_ID]],
            ['Sales', ['a', 'c']],
            [strings.unnamedBox, []],
        ])
        expect(list.agents.get(CHIEF_ID)).toMatchObject({ name: strings.chief, picture: 'chief.png', boxLabel: strings.chiefsOffice })
        expect(list.buildings[0].deptId).toBeNull()
    })

    it("calls Chief's own Dept. Chief's Office, its other members the Executive Suite, and keeps its hub name", () => {
        const list = hqListFrom(snap([agent('g', 'h', 0, { name: 'Test Assistant' }), agent('ch', 'h', 1, { name: 'Chief' }), agent('a', 'b', 2)], [{ id: 'h', name: 'Front Office', createdAt: '1' }, { id: 'b', name: 'Sales', createdAt: '2' }], { agentId: 'ch', status: 'idle' }), strings, 'chief.png')
        expect(groups(list)).toEqual([
            [strings.chiefsOffice, ['ch']],
            [strings.executiveSuite, ['g']],
            ['Sales', ['a']],
        ])
        expect(list.buildings.slice(0, 2).map((group) => group.deptId)).toEqual(['h', 'h'])
        expect(list.depts.get('h')).toEqual({ label: strings.chiefsOffice, hubName: 'Front Office' })
        expect(list.agents.get('g')?.boxLabel).toBe(strings.chiefsOffice)
        expect(list.agents.get('ch')?.name).toBe('Chief')
    })

    it("calls the rest of Butler's Wing by its own name", () => {
        const list = hqListFrom(snap([agent('bu', 'h', 0, { name: 'Butler' }), agent('r', 'h', 1)], [{ id: 'h', name: 'Home Base', createdAt: '1' }], { agentId: 'bu', status: 'idle' }), strings, 'butler.png')
        expect(groups(list)).toEqual([
            [strings.chiefsOffice, ['bu']],
            ['Home Base', ['r']],
        ])
    })

    it('lists a Crew Member whose Dept. is not in the read under No Dept.', () => {
        const list = hqListFrom(snap([agent('a', 'b', 0), agent('lost', 'gone', 1)]), strings, 'chief.png')
        expect(groups(list).at(-1)).toEqual([strings.noDept, ['lost']])
        expect(list.buildings.at(-1)?.deptId).toBeNull()
        expect(list.agents.get('lost')?.boxLabel).toBe(strings.noDept)
    })

    it('lists nothing before the first read', () => {
        expect(hqListFrom(null, strings, 'chief.png').buildings).toEqual([])
    })
})

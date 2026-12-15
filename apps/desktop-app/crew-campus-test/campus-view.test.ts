import { hashedBuddyLook } from '@rerun/ui/iso-grid/buddy-look'
import { describe, expect, it } from 'vitest'

import { AtlasLayout, cellAt, PER_PAGE } from '../src/renderer/src/crew-blocks/campus/atlas'
import { campusView } from '../src/renderer/src/crew-blocks/campus/model'
import { blocksStrings } from '../src/shared/crew-blocks/strings'
import { CHIEF_ID, HQ_KEY, type Snapshot, type SnapshotAgent } from '../src/shared/crew-blocks/types'

const strings = blocksStrings('en')
const agent = (id: string, boxId: string, createdOrder: number, extra: Partial<SnapshotAgent> = {}): SnapshotAgent => ({ id, name: id.toUpperCase(), boxId, createdOrder, status: 'idle', disabled: false, pictureUrl: null, pictureTile: null, pictureKind: 'buddy', cube: null, templateId: null, look: null, ...extra })
const snap = (agents: SnapshotAgent[], boxes = [{ id: 'b', name: 'Sales', createdAt: '2026-01-01' }]): Snapshot => ({ workspaceId: '7', workspaceName: null, boxes, agents, chief: { agentId: 'chief-of-staff', status: 'working' }, pending: 0, fetchedAt: '', note: null })

describe('campusView', () => {
    it("[CREW-CUBED] seats the coworker named Chief in Crew HQ, with no Chief of Staff", () => {
        const chief = agent('ch', 'f', 0, { name: 'Chief', pictureTile: 'data:ch', pictureKind: 'cutout' })
        const view = campusView({ ...snap([chief, agent('a', 'b', 1)], [{ id: 'f', name: 'Front Office', createdAt: '1' }, { id: 'b', name: 'Sales', createdAt: '2' }]), chief: { agentId: 'ch', status: 'idle' } }, strings, 'chief.png')
        expect(view.model.buildingOf.get('ch')).toBe(HQ_KEY)
        expect(view.tiles.map((tile) => tile.agentId)).toEqual(['ch'])
    })

    it('[CREW-CUBED] seats the rest of the Crew HQ Box on Crew HQ floor 1, under Chief', () => {
        const chief = agent('ch', 'h', 1, { name: 'Chief' })
        const guest = agent('g', 'h', 0, { name: 'Test Assistant' })
        const view = campusView({ ...snap([guest, chief], [{ id: 'h', name: 'Crew HQ', createdAt: '1' }]), chief: { agentId: 'ch', status: 'idle' } }, strings, 'chief.png')
        expect(view.model.buildingOf.get('g')).toBe(HQ_KEY)
        const hq = view.model.scene.buildings.find((b) => b.key === HQ_KEY)
        expect(hq?.seats.map((s) => [s.agentId, s.floor])).toEqual([
            ['ch', 0],
            ['g', 1],
        ])
    })

    it('words the sign of a full building', () => {
        const many = Array.from({ length: 16 }, (_, i) => agent(`a${i}`, 'b', i))
        expect(campusView(snap(many), strings, 'chief.png').model.buildings.get('b')!.sign).toBe('Sales · +3 more')
    })

    it('marks the building of an agent in error, and of one waiting', () => {
        const view = campusView(snap([agent('a', 'b', 0, { status: 'waiting' }), agent('c', 'x', 1, { status: 'error' })], [{ id: 'b', name: 'S', createdAt: '1' }, { id: 'x', name: 'X', createdAt: '2' }]), strings, 'chief.png')
        expect(view.model.buildings.get('b')!.worst).toBe('waiting')
        expect(view.model.buildings.get('x')!.worst).toBe('error')
    })

    it('tiles only agents with a picture, the Chief always', () => {
        const view = campusView(snap([agent('a', 'b', 0, { pictureTile: 'data:a', pictureKind: 'cutout' }), agent('c', 'b', 1, { pictureTile: 'data:c', pictureKind: 'upload' }), agent('d', 'b', 2)]), strings, 'chief.png')
        expect(view.tiles).toEqual([
            { agentId: CHIEF_ID, dataUrl: 'chief.png', flat: false },
            { agentId: 'a', dataUrl: 'data:a', flat: false },
            { agentId: 'c', dataUrl: 'data:c', flat: true },
        ])
    })
})

describe('buddy colour', () => {
    it('is the main app\'s hashed colour when the agent has no look, and its own colour when it has one', () => {
        const view = campusView(snap([agent('plain', 'b', 0), agent('dressed', 'b', 1, { look: { eyes: 'dot', mouth: 'none', color: '#00b862' } as SnapshotAgent['look'] })]), strings, 'chief.png')
        expect(view.model.agents.get('plain')!.buddyColour).toBe(parseInt(hashedBuddyLook('plain').color.slice(1), 16))
        expect(view.model.agents.get('dressed')!.buddyColour).toBe(0x00b862)
    })
})

describe('AtlasLayout', () => {
    it('keeps a key in its cell and reuses freed cells', () => {
        const layout = new AtlasLayout()
        expect(layout.place(['a', 'b', 'c']).fresh).toEqual(['a', 'b', 'c'])
        const second = layout.place(['a', 'c', 'd'])
        expect(second.fresh).toEqual(['d'])
        expect(second.cells.get('d')).toEqual(cellAt(0, 1))
        expect(second.cells.get('c')).toEqual(cellAt(0, 2))
    })
    it('opens a second page past 256 tiles', () => {
        const layout = new AtlasLayout()
        layout.place(Array.from({ length: PER_PAGE + 1 }, (_, i) => `k${i}`))
        expect(layout.pages()).toBe(2)
    })
})

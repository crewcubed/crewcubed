import { CUBE_NAMES } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'
import { hqFacesFrom } from '../src/renderer/src/crew-blocks/hq/adapt'
import { nearestCube } from '../src/renderer/src/crew-blocks/hq/libraryCubes'
import prints from '../src/renderer/src/crew-blocks/hq/art/cube-prints.json'
import library from './fixtures-library-prints.json'
import { CHIEF_ID, type Snapshot, type SnapshotAgent } from '../src/shared/crew-blocks/types'

// Prints of two pictures of the Crew Cubed library, made in Chromium: a copy of Chase, and one of Chief framed larger.
describe('library pictures that are cubes', () => {
    it('has a print for every cube', () => {
        for (const name of CUBE_NAMES) expect((prints.prints as Record<string, number[]>)[name.toLowerCase()]).toHaveLength(prints.size * prints.size * 3)
    })

    it('knows a library copy of a cube or of Chief, and nothing else', () => {
        expect(nearestCube(library.chaseCopy)).toBe(CUBE_NAMES.indexOf('Chase'))
        expect(nearestCube(library.chiefCopy)).toBe('chief')
        expect(nearestCube(new Array(prints.size * prints.size * 3).fill(255))).toBeNull()
        for (const [index, name] of CUBE_NAMES.entries()) expect(nearestCube((prints.prints as Record<string, number[]>)[name.toLowerCase()])).toBe(name === 'Chief' ? 'chief' : index)
    })

    it('draws such a Crew Member as its cube, arms and legs included', () => {
        const agent: SnapshotAgent = { id: 'a', name: 'a', boxId: 'b', createdOrder: 0, status: 'idle', disabled: false, pictureUrl: 'data:image/webp;base64,x', pictureTile: null, pictureKind: 'cutout', cube: null, templateId: null, look: null }
        const snapshot: Snapshot = { workspaceId: '7', workspaceName: 'Acme', boxes: [], agents: [agent], chief: { agentId: CHIEF_ID, status: 'idle' }, pending: 0, fetchedAt: '', note: null }
        expect(hqFacesFrom(snapshot, 'chief.png').get('a')?.limbs).toBeNull()
        const face = hqFacesFrom(snapshot, 'chief.png', new Map([['a', CUBE_NAMES.indexOf('Chase')]])).get('a')
        expect(face?.limbs).not.toBeNull()
        expect(face?.picture).toBe(agent.pictureUrl)
        const chief = hqFacesFrom(snapshot, 'chief.png', new Map([['a', 'chief' as const]])).get('a')
        expect(chief?.picture).toBe('chief.png')
        expect(chief?.limbs).not.toBeNull()
    })
})

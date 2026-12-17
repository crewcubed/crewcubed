// [CREW-CUBED] Chief keeps his own arms and legs when his library picture matches no cube (Jason, 2026-12-17).
import { describe, expect, it } from 'vitest'
import type { Snapshot } from '../src/shared/crew-blocks/types'

// The renderer's module is loaded by path: the node typecheck that covers test/ does not read .tsx files.
const ADAPT: string = '../src/renderer/src/crew-blocks/hq/adapt'
type Faces = Map<string, { picture: string | null; kind: string; limbs: object | null }>
const { hqFacesFrom } = (await import(ADAPT)) as { hqFacesFrom: (snapshot: Snapshot, chiefPicture: string, libraryCubes?: Map<string, number | 'chief'>) => Faces }

const agent = (id: string, extra: object = {}) => ({ id, look: null, pictureUrl: 'data:x', pictureTile: 'data:x', pictureKind: 'cutout', cube: null, ...extra })
const snapshot = (agents: object[]) => ({ agents, chief: { agentId: 'c1', status: 'idle' } }) as unknown as Snapshot

describe("Chief's arms and legs", () => {
    it('are his own in a library picture no cube claims, and only his', () => {
        const faces = hqFacesFrom(snapshot([agent('c1'), agent('a2')]), 'chief.png')
        expect(faces.get('c1')).toMatchObject({ picture: 'chief.png', kind: 'cube' })
        expect(faces.get('c1')!.limbs).not.toBeNull()
        expect(faces.get('a2')!.limbs).toBeNull()
    })

    it('follow the cube he wears, and an upload stays an upload', () => {
        expect(hqFacesFrom(snapshot([agent('c1')]), 'chief.png', new Map([['c1', 3]])).get('c1')!.picture).toBe('data:x')
        expect(hqFacesFrom(snapshot([agent('c1', { cube: 5 })]), 'chief.png').get('c1')!.picture).toBe('data:x')
        expect(hqFacesFrom(snapshot([agent('c1', { pictureKind: 'upload' })]), 'chief.png').get('c1')!.kind).toBe('upload')
    })
})

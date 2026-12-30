// [CREW-CUBED] Chief keeps his own arms and legs when his library picture matches no cube (Jason, 2026-12-17).
import { describe, expect, it } from 'vitest'
import type { Snapshot } from '../src/shared/crew-blocks/types'

// The renderer's module is loaded by path: the node typecheck that covers test/ does not read .tsx files.
const ADAPT: string = '../src/renderer/src/crew-blocks/hq/adapt'
type Faces = Map<string, { picture: string | null; kind: string; limbs: object | null }>
const { hqFacesFrom } = (await import(ADAPT)) as { hqFacesFrom: (snapshot: Snapshot, libraryCubes?: Map<string, number | 'chief'>) => Faces }

const agent = (id: string, extra: object = {}) => ({ id, name: id === 'c1' ? 'Chief' : 'Ann', look: null, pictureUrl: 'data:x', pictureTile: 'data:x', pictureKind: 'cutout', cube: null, ...extra })
const snapshot = (agents: object[]) => ({ agents, chief: { agentId: 'c1', status: 'idle' } }) as unknown as Snapshot

describe("Chief's arms and legs", () => {
    it('are his own in a library picture no cube claims, and only his', () => {
        const faces = hqFacesFrom(snapshot([agent('c1'), agent('a2')]))
        expect(faces.get('c1')).toMatchObject({ kind: 'cube', whole: true })
        expect(faces.get('c1')!.limbs).not.toBeNull()
        expect(faces.get('a2')!.limbs).toBeNull()
    })

    it("are Butler's own in a home, from the first frame, whatever colour his look carries", () => {
        const green = { look: { eyes: 'cyclops', mouth: 'smile', color: '#00b862' } }
        for (const loading of [{}, { pictureKind: 'buddy', pictureUrl: null, pictureTile: null }]) {
            const face = hqFacesFrom(snapshot([agent('c1', { ...green, ...loading, name: 'Butler' })])).get('c1')!
            expect(face).toMatchObject({ whole: true })
            expect(face.picture).toContain('butler')
            expect(face.limbs).not.toBeNull()
        }
    })

    it('are the ones in the picture for anybody else the app does not know yet', () => {
        expect(hqFacesFrom(snapshot([agent('a2')])).get('a2')).toMatchObject({ picture: 'data:x', asDrawn: true })
    })

    it('are not drawn at all while the picture is on its way, and nobody without one waits', () => {
        const face = (look: object) => hqFacesFrom(snapshot([agent('a2', { look, pictureKind: 'buddy', pictureUrl: null, pictureTile: null })])).get('a2')
        expect(face({ color: '#00b862', image: { id: 'i', url: 'https://x/i.png' } })).toMatchObject({ kind: 'plain', loading: true })
        expect(face({ color: '#00b862' })).not.toHaveProperty('loading')
    })

    it('follow the cube he wears, and an upload stays an upload', () => {
        expect(hqFacesFrom(snapshot([agent('c1')]), new Map([['c1', 3]])).get('c1')!.picture).toContain('quinn')
        expect(hqFacesFrom(snapshot([agent('c1', { cube: 5 })])).get('c1')!.picture).toContain('holly')
        expect(hqFacesFrom(snapshot([agent('c1', { pictureKind: 'upload' })])).get('c1')!.kind).toBe('upload')
    })
})

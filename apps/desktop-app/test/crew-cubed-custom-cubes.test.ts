// [CREW-CUBED] The cubes customers make in Crew HQ (docs/crew-cubed/designs/custom-cubes.md).
import { describe, expect, it } from 'vitest'

const CODE = '1.happy.-.-.-.2b8cf0'
const ADAPT: string = '../src/renderer/src/crew-blocks/hq/adapt'
const { hqFacesFrom } = (await import(ADAPT)) as { hqFacesFrom: (snapshot: object, chiefPicture: string, libraryCubes: Map<string, number>, customCubes: Map<string, object>) => Map<string, object> }
const wearing = (customCube: string) => ({ chief: { agentId: 'c1', status: 'idle' }, agents: [{ id: 'c1', look: null, pictureUrl: 'data:x', pictureTile: 'data:x', pictureKind: 'cutout', cube: null, customCube }] })
const art = { body: 'body', armL: 'al', armR: 'ar', legL: 'll', legR: 'lr' }

describe('a custom cube in Crew HQ', () => {
    it('is its own body, arms and legs, for Chief too', () => {
        expect(hqFacesFrom(wearing(CODE), 'chief.png', new Map(), new Map([[CODE, art]])).get('c1')).toMatchObject({ picture: 'body', whole: true, colour: '#2b8cf0', limbs: { armL: 'al', armR: 'ar', legL: 'll', legR: 'lr' } })
    })

    it('is its color until it is drawn, and the picture of the hub when this app cannot draw it', () => {
        expect(hqFacesFrom(wearing(CODE), 'chief.png', new Map(), new Map()).get('c1')).toMatchObject({ kind: 'plain', colour: '#2b8cf0' })
        expect(hqFacesFrom({ ...wearing('9.x'), chief: null }, 'chief.png', new Map(), new Map()).get('c1')).toMatchObject({ kind: 'cube', picture: 'data:x' })
    })
})

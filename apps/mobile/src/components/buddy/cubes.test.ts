import { lookWearingCube } from '@rerun/contracts'

import { CUBES, cubeOf, triedCube } from './cubes'

describe('cubeOf', () => {
    it('wears the cube saved in its look', () => {
        expect(cubeOf('agent-1', lookWearingCube({ eyes: 'pill', mouth: 'none', color: '#0f52ff' }, 12))).toBe(CUBES[12])
    })

    it('keeps the hashed cube when nothing was picked', () => {
        expect(cubeOf('agent-1', { eyes: 'pill', mouth: 'none' })).toBe(cubeOf('agent-1'))
    })

    it('previews the cube being picked whatever the id', () => {
        expect(cubeOf('new-abc', triedCube(5))).toBe(CUBES[5])
        expect(cubeOf('real-id', triedCube(5))).toBe(CUBES[5])
    })
})

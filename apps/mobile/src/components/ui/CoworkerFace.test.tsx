// [CREW-CUBED] Rerun 0.18.0 moved these faces to a drawing of its own (FrontBuddy), which brought its boxes back.
import { render, screen } from '@testing-library/react-native'

import { cubeOf } from '@/components/buddy/cubes'

import { CoworkerFace } from './CoworkerFace'

describe('CoworkerFace', () => {
    it('wears the cube agent of its coworker', async () => {
        await render(<CoworkerFace coworker={{ id: 'agent-1', kind: 'coworker', status: 'idle' }} size={56} animated={false} />)

        expect(screen.getByTestId('coworker-picture-image').props.source).toEqual([cubeOf('agent-1').image])
    })
})

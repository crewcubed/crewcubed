import { customCubeOf } from '@rerun/contracts'
import { render, screen } from '@testing-library/react-native'

import type { BuddyLook } from '@/components/buddy/look'
import { BuddyLooksProvider } from '@/components/buddy/looks'

import { ChatFace } from './ChatFace'

const PICTURE = 'https://app.crewcubed.com/coworker-images/upload-1.png'
const looks = new Map<string, BuddyLook>([['custom', { picture: PICTURE, customCube: customCubeOf('1.happy.chef.apron.mug.2b8cf0')! }]])

describe('ChatFace', () => {
    it.each(['thinking', 'waiting', 'rest'] as const)('shows the cube its customer made while it is %s', async act => {
        await render(
            <BuddyLooksProvider looks={looks}>
                <ChatFace agentId="custom" act={act} />
            </BuddyLooksProvider>,
        )

        expect(screen.getByTestId('coworker-picture-image').props.source).toEqual([{ uri: PICTURE }])
    })
})

// [CREW-CUBED]
import { CHIEF_DESCRIPTION } from '@rerun/contracts'
import { render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { ChiefWords, isChiefChat } from './crew-cubed-chief-words'
import { AssistantMessage, UserBubble } from './Messages'

jest.mock('@/config/environment', () => ({ environment: { apiUrl: 'https://hub.test' } }))
jest.mock('@/auth/AuthProvider', () => ({ AuthProvider: ({ children }: { children: unknown }) => children, useAuth: () => ({ status: 'signedIn', workspaceId: 1, caller: {} }), useWorkspacePermissions: () => new Set(), useCan: () => false }))
jest.mock('@/data/useWorkspaceAgents', () => ({ useWorkspaceAgents: () => ({ agents: [], loading: false }) }))
jest.mock('react-native-svg', () => ({ __esModule: true, default: () => null, Path: () => null, Circle: () => null, Rect: () => null, G: () => null }))

const chat = (id: string, name: string, role = '', kind: 'coworker' | 'foreman' = 'coworker') => ({ id, kind, name, role })

describe('Chief in the phone chat', () => {
    it('is our Chief, whatever he is called, or the built-in one', () => {
        expect(isChiefChat(chat('1', 'Chief'))).toBe(true)
        expect(isChiefChat(chat('1', 'Max', CHIEF_DESCRIPTION))).toBe(true)
        expect(isChiefChat(chat('foreman', 'Chief of Staff', '', 'foreman'))).toBe(true)
        expect(isChiefChat(chat('2', 'Aaron', 'Asset Manager'))).toBe(false)
    })

    it('says Crew Member, and leaves what the person wrote alone', async () => {
        await render(
            <GestureHandlerRootView>
                <ChiefWords value>
                    <UserBubble text="How many coworkers do I have?" />
                    <AssistantMessage text="You have three coworkers." showActions={false} />
                </ChiefWords>
            </GestureHandlerRootView>
        )
        expect(screen.getByText('How many coworkers do I have?')).toBeTruthy()
        expect(screen.getByText('You have three Crew Members.')).toBeTruthy()
    })

    it('leaves the answer of another Crew Member as it wrote it', async () => {
        await render(<AssistantMessage text="Your new coworker is here." showActions={false} />)
        expect(screen.getByText('Your new coworker is here.')).toBeTruthy()
    })
})

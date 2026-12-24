// [CREW-CUBED] Link a Computer shared Rerun's download page (Jason, 2026-12-23).
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Platform, Share } from 'react-native'

import { ComputersScreen } from './ComputerScreens'

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => ({}), useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]) }))
jest.mock('@/auth/useCaller', () => {
    const caller = { accessToken: 'token', workspaceId: 1 }
    return { useCaller: () => caller }
})
jest.mock('@/data/useForemanName', () => ({ foremanLabel: () => '', useChiefOfStaff: () => false, useForemanName: () => '' }))
jest.mock('@/data/useWorkspaceAgents', () => ({ useWorkspaceAgents: () => [] }))
jest.mock('@/data/useBrand', () => ({ useBrandName: () => 'Crew Cubed' }))
jest.mock('@/api/computers', () => ({ readComputers: () => Promise.resolve({ computers: [], canLink: true }) }))
jest.mock('@/components/settings/SettingsSheet', () => ({ SettingsSheet: ({ children }: { children: unknown }) => children }))

it("shares Crew Cubed's download page", async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined })
    await render(<ComputersScreen />)

    fireEvent.press(await screen.findByTestId('link-computer'))

    const url = 'https://crewcubed.com/features/apps/#download'
    expect(share).toHaveBeenCalledWith(Platform.OS === 'ios' ? { url } : { message: url })
})

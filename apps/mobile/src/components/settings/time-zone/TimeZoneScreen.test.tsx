import { fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { TimeZoneScreen } from '@/components/settings/time-zone/TimeZoneScreen'

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useNavigation: () => ({ getState: () => ({ index: 1 }) }) }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => mockAuth }))
jest.mock('@/lib/time', () => ({ ...jest.requireActual('@/lib/time'), deviceTimeZone: () => 'America/Los_Angeles' }))
const mockAuth = { session: { access_token: 'token' }, me: { workspace: { id: 7 } } }

const ZONES = ['America/Los_Angeles', 'America/New_York', 'Asia/Tokyo', 'UTC']
const fake = () => ({ read: jest.fn().mockResolvedValue({ timeZone: 'America/New_York', zones: ZONES }), change: jest.fn(async (_caller: unknown, timeZone: string) => ({ timeZone })) })
const checked = (zone: string) => screen.getByTestId(`zone-${zone}`).props.accessibilityState.checked

describe('Preferences → Time Zone', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    beforeEach(() => alert.mockClear())

    it("offers the one in use and the phone's, and saves a tap", async () => {
        const actions = fake()
        await render(<TimeZoneScreen actions={actions} />)
        await screen.findByTestId('zone-America/New_York')
        expect(checked('America/New_York')).toBe(true)
        expect(screen.queryByTestId('zone-Asia/Tokyo')).toBeNull()
        await fireEvent.press(screen.getByTestId('zone-America/Los_Angeles'))
        expect(actions.change).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, 'America/Los_Angeles')
        expect(checked('America/Los_Angeles')).toBe(true)
    })

    it('finds any other by its city, spaces included', async () => {
        await render(<TimeZoneScreen actions={fake()} />)
        await fireEvent.changeText(await screen.findByPlaceholderText('Search for a city'), 'new y')
        expect(screen.getByTestId('zone-America/New_York')).toBeTruthy()
        await fireEvent.changeText(screen.getByPlaceholderText('Search for a city'), 'atlantis')
        expect(screen.getByText('No time zone matches. Try a bigger city nearby.')).toBeTruthy()
    })

    it('goes back to the one before when it was not saved', async () => {
        const actions = fake()
        actions.change.mockRejectedValue(new Error('Try again in a moment.'))
        await render(<TimeZoneScreen actions={actions} />)
        await fireEvent.press(await screen.findByTestId('zone-America/Los_Angeles'))
        expect(alert).toHaveBeenCalledWith("Couldn't change the time zone", 'Try again in a moment.')
        expect(checked('America/New_York')).toBe(true)
    })
})

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import SharedCrewMember from '@/app/share/[code]'
import { addShare, readShare, ServiceCallError } from '@/data/crew-cubed-service'

const CODE = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345'
const CARD = {
    name: 'Scott',
    description: 'Answers the phone.',
    picture: 'https://hub.test/coworker-images/robot.webp',
    skills: ['Triage', 'Notes'],
    schedules: 1,
    apps: [{ name: 'Gmail', icon: null }],
    keys: 1,
    signIns: 4,
    carries: { memories: false, database: false, files: false },
}
const mockDismissAll = jest.fn()

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ code: 'AbCdEfGhIjKlMnOpQrStUvWxYz012345' }), router: { back: jest.fn(), dismissAll: () => mockDismissAll() } }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 't' }, me: { workspace: { id: 7 } } }) }))
jest.mock('use-intl', () => ({ useTranslations: () => (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key) }))
jest.mock('@/components/templates/DeptPicker', () => {
    const { Pressable, Text } = jest.requireActual('react-native')
    return { DeptPicker: ({ visible, onPick }: { visible: boolean; onPick: (dept: { id: string; name: string }) => void }) => (visible ? <Pressable onPress={() => onPick({ id: 'dept1', name: 'Front Desk' })}><Text>pick Front Desk</Text></Pressable> : null) }
})
jest.mock('@/data/crew-cubed-service', () => ({ ...jest.requireActual('@/data/crew-cubed-service'), readShare: jest.fn(), addShare: jest.fn() }))

const read = jest.mocked(readShare)
const add = jest.mocked(addShare)

beforeEach(() => {
    jest.restoreAllMocks()
    read.mockReset()
    add.mockReset()
    mockDismissAll.mockReset()
    jest.spyOn(Alert, 'alert').mockImplementation(() => {})
})

describe('a shared Crew Member on the phone', () => {
    it('shows what it comes with, then adds it to the Dept. picked and closes', async () => {
        read.mockResolvedValue(CARD)
        add.mockResolvedValue({ crewMemberId: 'copy1', name: 'Scott', switchedOn: true })
        await render(<SharedCrewMember />)
        await screen.findByText('Scott')
        expect(read).toHaveBeenCalledWith({ accessToken: 't', workspaceId: 7 }, CODE)
        expect(screen.getByText('Gmail')).toBeTruthy()
        expect(screen.getByText(/skills \{"n":2\}, schedules \{"n":1\}/)).toBeTruthy()
        fireEvent.press(screen.getByText('add'))
        fireEvent.press(await screen.findByText('pick Front Desk'))
        await waitFor(() => expect(mockDismissAll).toHaveBeenCalled())
        expect(add).toHaveBeenCalledWith({ accessToken: 't', workspaceId: 7 }, CODE, 'dept1')
        expect(Alert.alert).toHaveBeenCalledWith('added {"name":"Scott","dept":"Front Desk"}')
    })

    it("says the service's reason when the link no longer works, and tries again", async () => {
        read.mockRejectedValueOnce(new ServiceCallError('This link no longer works. Ask whoever sent it for a new one.', 'shareGone')).mockResolvedValueOnce(CARD)
        await render(<SharedCrewMember />)
        await screen.findByText('This link no longer works. Ask whoever sent it for a new one.')
        fireEvent.press(screen.getByText('retry'))
        await screen.findByText('Scott')
        expect(read).toHaveBeenCalledTimes(2)
    })
})

// [CREW-CUBED] The maker of a customer's own cube, in the sheet of a Crew Member (docs/crew-cubed/designs/custom-cubes.md).
import { customCubeOf } from '@rerun/contracts'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { IntlProvider } from 'use-intl'

import { BuddyLooksProvider } from '@/components/buddy/looks'
import type { BuddyLook } from '@/components/buddy/look'
import { messagesFor } from '@/i18n/messages'

import { CoworkerCubeSheet } from './CoworkerCubeSheet'

const mockSave = jest.fn()
const mockTakeOff = jest.fn()
const mockSetLook = jest.fn()

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }))
jest.mock('@/data/custom-cubes', () => ({ saveCustomCube: (...args: unknown[]) => mockSave(...args), takeOffCustomCube: (...args: unknown[]) => mockTakeOff(...args) }))
jest.mock('@/api/coworker', () => ({ fetchSavedCoworkerLook: async () => ({ eyes: 'dot', mouth: 'smile', color: '#0f52ff' }), setCoworkerLook: (...args: unknown[]) => mockSetLook(...args) }))
jest.mock('@/api/board', () => ({ fetchBoard: async () => ({ agents: [], overview: { agents: [] }, boxes: [] }) }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 't', user: { id: 'u1' } }, me: { user: { id: 'u1' }, workspace: { id: 7 } } }) }))
jest.mock('@/auth/supabase', () => ({ supabase: require('@/test/realtime').fakeSupabase }))

const WORN = customCubeOf('1.happy.-.-.-.2b8cf0')!
const open = (look: BuddyLook) =>
    render(
        <GestureHandlerRootView>
            <IntlProvider locale="en" messages={messagesFor('en')}>
                <BuddyLooksProvider looks={new Map([['gigi', look]])}>
                    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, right: 0, bottom: 34, left: 0 } }}>
                        <CoworkerCubeSheet agentId="gigi" onClose={() => {}} />
                    </SafeAreaProvider>
                </BuddyLooksProvider>
            </IntlProvider>
        </GestureHandlerRootView>
    )

describe('making a cube', () => {
    beforeEach(() => {
        for (const mock of [mockSave, mockTakeOff, mockSetLook]) mock.mockReset().mockResolvedValue(undefined)
        jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    })

    it('starts from the cube worn, dresses it part by part and saves it', async () => {
        await open({ picture: 'https://x.test/a.webp', customCube: WORN })
        await fireEvent.press(screen.getByTestId('cube-make'))
        for (const part of ['star', 'chef', 'suit', 'mug']) await fireEvent.press(screen.getByTestId(`part-${part}`))
        await fireEvent.press(screen.getByLabelText('Red'))
        await act(async () => fireEvent.press(screen.getByLabelText('Save Cube')))

        expect(mockSave).toHaveBeenCalledWith({ accessToken: 't', workspaceId: 7 }, 'gigi', { color: '#d92b2b', face: 'star', hat: 'chef', clothes: 'suit', held: 'mug', texture: null })
        expect(screen.getByTestId('cube-make')).toBeTruthy()
    })

    it('stays open with the same cube when it was not saved', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => {})
        mockSave.mockRejectedValue(new Error('offline'))
        await open({ customCube: WORN })
        await fireEvent.press(screen.getByTestId('cube-make'))
        await fireEvent.press(screen.getByTestId('part-cap'))
        await act(async () => fireEvent.press(screen.getByLabelText('Save Cube')))

        expect(Alert.alert).toHaveBeenCalled()
        expect(screen.getByTestId('part-cap').props.accessibilityState).toMatchObject({ selected: true })
    })

    it('takes it off for one of our own cubes, and leaves a photo alone', async () => {
        const custom = await open({ picture: 'https://x.test/a.webp', customCube: WORN })
        await act(async () => fireEvent.press(screen.getByTestId('cube-Grace')))
        expect(mockSetLook).toHaveBeenCalledTimes(1)
        expect(mockTakeOff).toHaveBeenCalledWith({ accessToken: 't', workspaceId: 7 }, 'gigi')
        await custom.unmount()
        mockTakeOff.mockClear()

        await open({ picture: 'https://x.test/photo.webp' })
        await act(async () => fireEvent.press(screen.getByTestId('cube-Grace')))
        expect(mockTakeOff).not.toHaveBeenCalled()
    })
})

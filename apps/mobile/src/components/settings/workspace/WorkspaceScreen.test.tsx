import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as ImagePicker from 'expo-image-picker'
import { Alert } from 'react-native'

import { WorkspaceScreen } from '@/components/settings/workspace/WorkspaceScreen'

const mockRefreshMe = jest.fn(async () => {})
const mockReload = jest.fn()
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useNavigation: () => ({ getState: () => ({ index: 1 }) }) }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token' }, me: { workspace: { id: 7, name: 'My Home', iconUrl: null, role: 'admin' } }, refreshMe: mockRefreshMe }) }))
jest.mock('@/components/home/WorkspaceMenu', () => ({ useWorkspaceList: () => ({ workspaces: [], reload: mockReload }) }))
jest.mock('@/config/crew-cubed-service', () => ({ ...jest.requireActual('@/config/crew-cubed-service'), SERVICE_ORIGIN: 'https://s.test' }))
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))

const library = jest.mocked(ImagePicker.launchImageLibraryAsync)
const picked = (base64: string) => ({ canceled: false, assets: [{ uri: 'file:///a.jpg', width: 9, height: 9, base64 }] }) as unknown as ImagePicker.ImagePickerResult

describe('Preferences → Workspace', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    let send: jest.Mock
    beforeEach(() => {
        jest.clearAllMocks()
        send = jest.fn(async (_url: string, init: RequestInit) => (init.method === 'PUT' ? new Response(null, { status: 204 }) : new Response(JSON.stringify({ id: 7, name: 'The Lees' }), { status: 200 })))
        globalThis.fetch = send as unknown as typeof fetch
    })
    const name = () => screen.getByTestId('field-workspace-name')

    it('starts from the name it has, saves the new one and shows it everywhere', async () => {
        await render(<WorkspaceScreen />)
        expect(name().props.value).toBe('My Home')
        await fireEvent.press(screen.getByText('Save Name'))
        await fireEvent.changeText(name(), '   ')
        await fireEvent.press(screen.getByText('Save Name'))
        expect(send).not.toHaveBeenCalled()
        await fireEvent.changeText(name(), ' The Lees ')
        await fireEvent.press(screen.getByText('Save Name'))
        expect(send).toHaveBeenCalledWith('https://s.test/v1/workspace', expect.objectContaining({ method: 'PATCH', body: '{"name":"The Lees"}' }))
        expect(mockReload).toHaveBeenCalledTimes(1)
        expect(mockRefreshMe).toHaveBeenCalledTimes(1)
    })

    it('sends the square picked from the library, and nothing when nobody picked', async () => {
        await render(<WorkspaceScreen />)
        library.mockResolvedValueOnce({ canceled: true, assets: null })
        await act(async () => void fireEvent.press(screen.getByText('Change Picture')))
        expect(send).not.toHaveBeenCalled()
        library.mockResolvedValueOnce(picked('QUJD'))
        await act(async () => void fireEvent.press(screen.getByText('Change Picture')))
        expect(library).toHaveBeenLastCalledWith(expect.objectContaining({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], base64: true }))
        expect(send).toHaveBeenCalledWith('https://s.test/v1/workspace/picture', expect.objectContaining({ method: 'PUT', body: '{"image":"QUJD"}' }))
        expect(mockRefreshMe).toHaveBeenCalledTimes(1)
    })

    it('says why when it was not saved, or the picture is too big', async () => {
        await render(<WorkspaceScreen />)
        send.mockImplementation(async () => new Response(JSON.stringify({ error: { code: 'badInput', message: 'This picture could not be read. Try another one.' } }), { status: 400 }))
        library.mockResolvedValueOnce(picked('QUJD'))
        await act(async () => void fireEvent.press(screen.getByText('Change Picture')))
        expect(alert).toHaveBeenLastCalledWith("Couldn't save it", 'This picture could not be read. Try another one.')
        expect(mockRefreshMe).not.toHaveBeenCalled()
        send.mockClear()
        library.mockResolvedValueOnce(picked('A'.repeat(4_000_004)))
        await act(async () => void fireEvent.press(screen.getByText('Change Picture')))
        expect(send).not.toHaveBeenCalled()
        expect(alert).toHaveBeenLastCalledWith("Couldn't save it", 'That picture is too big. Try a smaller one.')
    })
})

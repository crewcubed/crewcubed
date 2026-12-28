import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { RenameWorkspaceItem } from '@/components/home/RenameWorkspaceItem'
import { promptText } from '@/components/ui/system-dialogs'

const mockAuth = { role: 'admin' as string, refreshMe: jest.fn(async () => {}) }
jest.mock('@/auth/AuthProvider', () => ({
    useAuth: () => ({ session: { access_token: 'token' }, me: { workspace: { id: 7, name: 'My Home', role: mockAuth.role } }, refreshMe: mockAuth.refreshMe }),
}))
jest.mock('@/config/crew-cubed-service', () => ({ ...jest.requireActual('@/config/crew-cubed-service'), SERVICE_ORIGIN: 'https://s.test' }))
jest.mock('@/components/ui/system-dialogs', () => ({ promptText: jest.fn() }))
jest.mock('@/components/ui/NativeMenu', () => {
    const { Pressable, Text } = jest.requireActual('react-native')
    return { MenuItem: ({ label, onPress }: { label: string; onPress: () => void }) => <Pressable onPress={onPress}><Text>{label}</Text></Pressable> }
})
jest.mock('use-intl', () => ({ useTranslations: () => (key: string, values: Record<string, string> = {}) => [key, ...Object.values(values)].join(' ') }))

describe('Rename Workspace in the workspace menu', () => {
    let alert: jest.SpyInstance
    let send: jest.Mock
    const onRenamed = jest.fn()
    const submit = async (name: string) => {
        await render(<RenameWorkspaceItem onRenamed={onRenamed} />)
        await fireEvent.press(screen.getByText('menu'))
        await act(async () => jest.mocked(promptText).mock.calls.at(-1)![0].onSubmit(name))
    }
    beforeEach(() => {
        jest.clearAllMocks()
        mockAuth.role = 'admin'
        alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
        send = jest.fn(async () => new Response(JSON.stringify({ id: 7, name: 'The Lees' }), { status: 200 }))
        globalThis.fetch = send as unknown as typeof fetch
    })

    it('is not there for somebody who is not an admin', async () => {
        mockAuth.role = 'member'
        await render(<RenameWorkspaceItem />)
        expect(screen.toJSON()).toBeNull()
    })

    it('starts from the name it has, saves the new one and reads it again', async () => {
        await submit(' The Lees ')
        expect(jest.mocked(promptText).mock.calls[0]![0].defaultValue).toBe('My Home')
        expect(send.mock.calls[0]).toEqual(['https://s.test/v1/workspace', expect.objectContaining({ method: 'PATCH', body: '{"name":"The Lees"}' })])
        expect(onRenamed).toHaveBeenCalledTimes(1)
        expect(mockAuth.refreshMe).toHaveBeenCalledTimes(1)
        expect(alert).not.toHaveBeenCalled()
    })

    it.each(['', '   ', 'My Home', 'x'.repeat(61)])('sends nothing for %j', async name => {
        await submit(name)
        expect(send).not.toHaveBeenCalled()
        expect(alert).toHaveBeenCalledTimes(name.length > 60 ? 1 : 0)
    })

    it('says so when the service refuses, and keeps the old name', async () => {
        send.mockImplementation(async () => new Response(JSON.stringify({ error: { code: 'notAdmin', message: 'Only an admin of your workspace can do this.' } }), { status: 403 }))
        await submit('The Lees')
        expect(alert).toHaveBeenCalledWith('failed', 'Only an admin of your workspace can do this.')
        expect(mockAuth.refreshMe).not.toHaveBeenCalled()
    })

    it('does not call it a failure when only reading it again fails', async () => {
        mockAuth.refreshMe.mockRejectedValueOnce(new Error('offline'))
        await submit('The Lees')
        expect(alert).not.toHaveBeenCalled()
    })
})

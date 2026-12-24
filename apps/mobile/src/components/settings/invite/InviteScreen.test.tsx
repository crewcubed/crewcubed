import { fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { InviteScreen } from '@/components/settings/invite/InviteScreen'

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useNavigation: () => ({ getState: () => ({ index: 1 }) }) }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => mockAuth }))
const mockAuth = { session: { access_token: 'token' }, me: { workspace: { id: 7 } } }

const VIEW = { admin: true, depts: [{ id: 'sales', name: 'Sales' }, { id: 'hr', name: 'HR' }], picks: [] }
const fake = (view: object = VIEW) => ({ load: jest.fn().mockResolvedValue(view), send: jest.fn(async (_caller: unknown, email: string, deptIds: string[] | null) => ({ email, deptIds })) })

describe('Preferences → Invite Members', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    beforeEach(() => alert.mockClear())

    it('invites with the picked Depts. only, then starts afresh', async () => {
        const actions = fake()
        await render(<InviteScreen actions={actions} />)
        await fireEvent.press(await screen.findByTestId('invite-choose'))
        expect(screen.getByText('With none picked, they join without a Dept.')).toBeTruthy()
        await fireEvent(screen.getByTestId('invite-dept-hr'), 'valueChange', true)
        await fireEvent.press(screen.getByText('Send Invitation'))
        expect(actions.send).not.toHaveBeenCalled()
        await fireEvent.changeText(screen.getByTestId('field-invite-email'), ' ann@shop.com ')
        await fireEvent.press(screen.getByText('Send Invitation'))
        expect(actions.send).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, 'ann@shop.com', ['hr'])
        expect(alert).toHaveBeenCalledWith('Invitation Sent', 'ann@shop.com gets HR when they join.')
        expect(screen.getByTestId('field-invite-email').props.value).toBe('')
    })

    it('gives every Dept. unless told otherwise', async () => {
        const actions = fake()
        await render(<InviteScreen actions={actions} />)
        await fireEvent.changeText(await screen.findByTestId('field-invite-email'), 'ann@shop.com')
        await fireEvent.press(screen.getByText('Send Invitation'))
        expect(actions.send).toHaveBeenCalledWith(expect.anything(), 'ann@shop.com', null)
    })

    it('says why it was not sent and keeps what was written', async () => {
        const actions = fake()
        actions.send.mockRejectedValue(new Error('This person is already in your workspace.'))
        await render(<InviteScreen actions={actions} />)
        await fireEvent.changeText(await screen.findByTestId('field-invite-email'), 'ann@shop.com')
        await fireEvent.press(screen.getByText('Send Invitation'))
        expect(alert).toHaveBeenCalledWith("Couldn't Send the Invitation", 'This person is already in your workspace.')
        expect(screen.getByTestId('field-invite-email').props.value).toBe('ann@shop.com')
    })

    it('shows a member no form', async () => {
        await render(<InviteScreen actions={fake({ admin: false, depts: [], picks: [] })} />)
        expect(await screen.findByText('Only an admin of your workspace can invite people.')).toBeTruthy()
        expect(screen.queryByText('Send Invitation')).toBeNull()
    })
})

import { renderHook } from '@testing-library/react-native'
import { router } from 'expo-router'

import { promptText, showActionSheet } from '@/components/ui/system-dialogs'
import { createDept } from '@/data/crew-cubed-service'

import { useAddMenu } from './crew-cubed-add-menu'

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('use-intl', () => ({ useTranslations: () => (key: string) => key }))
jest.mock('@/components/ui/system-dialogs', () => ({ promptText: jest.fn(), showActionSheet: jest.fn() }))
jest.mock('@/chat/pending-ask', () => ({ setPendingAsk: jest.fn() }))
jest.mock('@/components/chat/conversation-pages', () => ({ LAST_CONVERSATION: 'last' }))
jest.mock('@/config/crew-cubed-service', () => ({ SERVICE_ORIGIN: 'https://s.test' }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token' }, me: { workspace: { id: 7, role: 'admin' } } }) }))
jest.mock('@/data/crew-cubed-service', () => ({ createDept: jest.fn(async () => ({ id: 'b9', name: 'Ops' })), renameDept: jest.fn(), deleteDept: jest.fn() }))

describe("Home's + on Crew Cubed", () => {
    beforeEach(() => jest.clearAllMocks())

    it('offers a new Crew Member or a new Dept.', async () => {
        const reload = jest.fn()
        const { result } = await renderHook(() => useAddMenu(reload, false))
        result.current()
        const [request, select] = jest.mocked(showActionSheet).mock.calls[0]
        expect(request.options).toEqual(['newCrewMember', 'newDept', 'actions.cancel'])

        select(0)
        expect(router.push).toHaveBeenCalledWith('/new-coworker')

        select(1)
        const { onSubmit } = jest.mocked(promptText).mock.calls[0][0]
        onSubmit('  Ops ')
        expect(createDept).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, 'Ops')
        await new Promise<void>(resolve => setTimeout(resolve, 0))
        expect(reload).toHaveBeenCalled()
    })
})

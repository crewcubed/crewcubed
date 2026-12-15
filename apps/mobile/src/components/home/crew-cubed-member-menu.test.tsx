import { renderHook, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert } from 'react-native'

import { deleteCoworker, renameCoworker } from '@/api/coworker'
import { promptText, showActionSheet } from '@/components/ui/system-dialogs'
import { fetchServiceAbilities, listDepts, moveCrewMember, saveCrewMemberAsTemplate } from '@/data/crew-cubed-service'

import type { HomeCoworker } from './board'
import { useCrewMemberMenu } from './crew-cubed-member-menu'

const mockAuth = { role: 'admin' }
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('use-intl', () => ({ useTranslations: () => (key: string) => key }))
jest.mock('@/components/ui/system-dialogs', () => ({ promptText: jest.fn(), showActionSheet: jest.fn() }))
jest.mock('@/config/crew-cubed-service', () => ({ SERVICE_ORIGIN: 'https://s.test' }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token' }, me: { workspace: { id: 7, role: mockAuth.role } } }) }))
jest.mock('@/api/coworker', () => ({ renameCoworker: jest.fn(async () => {}), deleteCoworker: jest.fn(async () => {}) }))
jest.mock('@/data/crew-cubed-service', () => ({
    fetchServiceAbilities: jest.fn(async () => ({ orgTeam: false })),
    listDepts: jest.fn(async () => [{ id: 'b1', name: 'Sales' }, { id: 'b2', name: 'Ops' }]),
    moveCrewMember: jest.fn(async () => ({ crewMemberId: 'c1', deptId: 'b2' })),
    saveCrewMemberAsTemplate: jest.fn(async () => ({ templateId: 't', name: 'Ann' })),
}))

const ann = { id: 'c1', name: 'Ann', spaceId: 'b1' } as HomeCoworker
const caller = { accessToken: 'token', workspaceId: 7 }
const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0))
const sheet = (call = 0) => jest.mocked(showActionSheet).mock.calls[call]

describe("a long press on a Crew Member", () => {
    beforeEach(() => {
        jest.clearAllMocks()
        mockAuth.role = 'admin'
    })

    it("offers the desktop's menu, in its order, Delete marked", async () => {
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn()))
        result.current({ coworker: ann, chief: false, pin: { label: 'row.pinToTop', run: jest.fn() } })
        const [request, select] = sheet()
        expect(request.options).toEqual(['newConversation', 'card', 'row.pinToTop', 'rename', 'moveToDept', 'delete', 'actions.cancel'])
        expect(request.destructiveButtonIndex).toBe(5)
        select(0)
        expect(router.push).toHaveBeenCalledWith({ pathname: '/chat/[id]', params: { id: 'new', to: 'c1' } })
    })

    it('shows Save as Template only to the organization team, and saves under the name typed', async () => {
        jest.mocked(fetchServiceAbilities).mockResolvedValueOnce({ orgTeam: true })
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn()))
        await waitFor(() => expect(fetchServiceAbilities).toHaveBeenCalled())
        await flush()
        result.current({ coworker: ann, chief: false, pin: null })
        const [request, select] = sheet()
        expect(request.options).toContain('saveAsTemplate')
        select(request.options.indexOf('saveAsTemplate'))
        jest.mocked(promptText).mock.calls[0][0].onSubmit(' Closer ')
        expect(saveCrewMemberAsTemplate).toHaveBeenCalledWith(caller, 'c1', 'Closer')
    })

    it('moves to another Dept. and reloads the board', async () => {
        const reload = jest.fn()
        const { result } = await renderHook(() => useCrewMemberMenu(reload))
        result.current({ coworker: ann, chief: false, pin: null })
        const [request, select] = sheet()
        select(request.options.indexOf('moveToDept'))
        await flush()
        const [depts, pick] = sheet(1)
        expect(depts.options).toEqual(['Ops', 'actions.cancel'])
        pick(0)
        expect(moveCrewMember).toHaveBeenCalledWith(caller, 'c1', 'b2')
        await flush()
        expect(reload).toHaveBeenCalled()
        expect(listDepts).toHaveBeenCalledWith(caller)
    })

    it('tells a member who is not an admin that only an admin can move', async () => {
        mockAuth.role = 'member'
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn()))
        result.current({ coworker: ann, chief: false, pin: null })
        const [request, select] = sheet()
        select(request.options.indexOf('moveToDept'))
        expect(alert).toHaveBeenCalledWith('onlyAdmin', undefined, [{ text: 'ok' }])
        expect(listDepts).not.toHaveBeenCalled()
    })

    it('renames, and deletes only once confirmed', async () => {
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn()))
        result.current({ coworker: ann, chief: false, pin: null })
        sheet()[1](sheet()[0].options.indexOf('rename'))
        jest.mocked(promptText).mock.calls[0][0].onSubmit('Annie')
        expect(renameCoworker).toHaveBeenCalledWith(caller, 'c1', 'Annie')

        result.current({ coworker: ann, chief: false, pin: null })
        sheet(1)[1](sheet(1)[0].options.indexOf('delete'))
        expect(deleteCoworker).not.toHaveBeenCalled()
        const buttons = alert.mock.calls[0][2] as { onPress?: () => void }[]
        buttons[1].onPress?.()
        expect(deleteCoworker).toHaveBeenCalledWith(caller, 'c1')
    })

    it('gives the Chief only what opens', async () => {
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn()))
        result.current({ coworker: { ...ann, id: 'chief' }, chief: true, pin: null })
        expect(sheet()[0].options).toEqual(['newConversation', 'card', 'actions.cancel'])
    })
})

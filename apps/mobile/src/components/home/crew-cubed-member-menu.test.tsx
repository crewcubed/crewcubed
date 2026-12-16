import { renderHook, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import type { ReactElement } from 'react'
import { Alert, Platform } from 'react-native'

import { deleteCoworker, renameCoworker } from '@/api/coworker'
import { promptText, showActionSheet } from '@/components/ui/system-dialogs'
import { fetchServiceAbilities, listDepts, moveCrewMember, saveCrewMemberAsTemplate, switchCrewMember } from '@/data/crew-cubed-service'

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
    switchCrewMember: jest.fn(async () => ({ crewMemberId: 'c1', on: true })),
}))

const DEPTS = [{ id: 'b1', name: 'Sales' }, { id: 'b2', name: 'Ops' }]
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
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn(), DEPTS))
        result.current.open({ coworker: ann, chief: false, pin: { pinned: false, label: 'row.pinToTop', run: jest.fn() } })
        const [request, select] = sheet()
        expect(request.options).toEqual(['newConversation', 'card', 'row.pinToTop', 'rename', 'moveToDept', 'switchOff', 'delete', 'actions.cancel'])
        expect(request.destructiveButtonIndex).toBe(6)
        select(0)
        expect(router.push).toHaveBeenCalledWith({ pathname: '/chat/[id]', params: { id: 'new', to: 'c1' } })
    })

    it('shows Save as Template only to the organization team, and saves under the name typed', async () => {
        jest.mocked(fetchServiceAbilities).mockResolvedValueOnce({ orgTeam: true })
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn(), DEPTS))
        await waitFor(() => expect(fetchServiceAbilities).toHaveBeenCalled())
        await flush()
        result.current.open({ coworker: ann, chief: false, pin: null })
        const [request, select] = sheet()
        expect(request.options).toContain('saveAsTemplate')
        select(request.options.indexOf('saveAsTemplate'))
        jest.mocked(promptText).mock.calls[0][0].onSubmit(' Closer ')
        expect(saveCrewMemberAsTemplate).toHaveBeenCalledWith(caller, 'c1', 'Closer')
    })

    it('moves to another Dept. and reloads the board', async () => {
        const reload = jest.fn()
        const { result } = await renderHook(() => useCrewMemberMenu(reload, DEPTS))
        result.current.open({ coworker: ann, chief: false, pin: null })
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
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn(), DEPTS))
        result.current.open({ coworker: ann, chief: false, pin: null })
        const [request, select] = sheet()
        select(request.options.indexOf('moveToDept'))
        expect(alert).toHaveBeenCalledWith('onlyAdmin', undefined, [{ text: 'ok' }])
        expect(listDepts).not.toHaveBeenCalled()
    })

    it('renames, and deletes only once confirmed', async () => {
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn(), DEPTS))
        result.current.open({ coworker: ann, chief: false, pin: null })
        sheet()[1](sheet()[0].options.indexOf('rename'))
        jest.mocked(promptText).mock.calls[0][0].onSubmit('Annie')
        expect(renameCoworker).toHaveBeenCalledWith(caller, 'c1', 'Annie')

        result.current.open({ coworker: ann, chief: false, pin: null })
        sheet(1)[1](sheet(1)[0].options.indexOf('delete'))
        expect(deleteCoworker).not.toHaveBeenCalled()
        const buttons = alert.mock.calls[0][2] as { onPress?: () => void }[]
        buttons[1].onPress?.()
        expect(deleteCoworker).toHaveBeenCalledWith(caller, 'c1')
    })

    it('gives a pinned cube the same menu with icons, Unpin, Edit Pins and the Depts. as a submenu', async () => {
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn(), DEPTS))
        const rows = result.current.items({ coworker: ann, chief: false, pin: { pinned: true, label: 'pinned.unpin', run: jest.fn() }, editPins: { label: 'pinned.edit', run: jest.fn() } }) as ReactElement<{ label: string; icon?: string; destructive?: boolean; children?: ReactElement<{ label: string }>[] }>[]
        expect(rows.map(row => [row.props.label, row.props.icon])).toEqual([
            ['newConversation', 'plus'],
            ['card', 'info'],
            ['pinned.unpin', 'pin-off'],
            ['pinned.edit', 'arrow-up-down'],
            ['rename', 'pencil'],
            ['moveToDept', 'building'],
            ['switchOff', 'x'],
            ['delete', 'trash'],
        ])
        expect(rows[5].props.children?.map(dept => dept.props.label)).toEqual(['Ops'])
        expect(rows[7].props.destructive).toBe(true)
    })

    it('gives the Chief only what opens', async () => {
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn(), DEPTS))
        result.current.open({ coworker: { ...ann, id: 'chief' }, chief: true, pin: null })
        expect(sheet()[0].options).toEqual(['newConversation', 'card', 'actions.cancel'])
    })

    it('lets an admin switch a switched-off Crew Member on, and one that is on off', async () => {
        const reload = jest.fn()
        const { result } = await renderHook(() => useCrewMemberMenu(reload, DEPTS))
        result.current.open({ coworker: { ...ann, paused: true }, chief: false, pin: null })
        const [offRequest, selectOn] = sheet()
        expect(offRequest.options).toContain('switchOn')
        selectOn(offRequest.options.indexOf('switchOn'))
        expect(switchCrewMember).toHaveBeenCalledWith(caller, 'c1', true)
        await flush()
        expect(reload).toHaveBeenCalled()
        result.current.open({ coworker: { ...ann, paused: false }, chief: false, pin: null })
        const [onRequest, selectOff] = sheet(1)
        selectOff(onRequest.options.indexOf('switchOff'))
        expect(switchCrewMember).toHaveBeenLastCalledWith(caller, 'c1', false)
    })

    it('tells a member who is not an admin to ask one, and switches nothing', async () => {
        mockAuth.role = 'member'
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn(), DEPTS))
        result.current.open({ coworker: { ...ann, paused: true }, chief: false, pin: null })
        const [request, select] = sheet()
        select(request.options.indexOf('switchOn'))
        expect(alert).toHaveBeenCalledWith('onlyAdmin', undefined, expect.anything())
        expect(switchCrewMember).not.toHaveBeenCalled()
    })

    it("leaves the long press to the system's menu on iOS, so only one menu opens", async () => {
        const { result } = await renderHook(() => useCrewMemberMenu(jest.fn(), DEPTS))
        const input = { coworker: ann, chief: false, pin: null }
        const os = Platform.OS
        try {
            Platform.OS = 'ios'
            expect(result.current.rowLongPress(input)).toBeUndefined()
            Platform.OS = 'android'
            result.current.rowLongPress(input)?.()
            expect(showActionSheet).toHaveBeenCalledTimes(1)
        } finally {
            Platform.OS = os
        }
    })
})

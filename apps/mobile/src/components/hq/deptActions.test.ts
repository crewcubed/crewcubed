// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { Alert } from 'react-native'

import { showActionSheet } from '@/components/ui/system-dialogs'

import { showDeptActions, startNewDept, type DeptActionTexts } from './deptActions'

jest.mock('@/components/ui/system-dialogs', () => ({ promptText: jest.fn(), showActionSheet: jest.fn() }))

const texts: DeptActionTexts = {
    title: 'Sales',
    newDept: 'New Dept.',
    rename: 'Rename',
    delete: 'Delete',
    cancel: 'Cancel',
    newDeptPrompt: 'Name?',
    renamePrompt: 'Rename Sales',
    create: 'Create',
    save: 'Save',
    deleteTitle: 'Delete Sales?',
    deleteBody: 'Empty it first.',
    askCreate: name => `create ${name}`,
    askRename: name => `rename ${name}`,
    askDelete: 'delete',
    noChiefOfStaff: 'Use the Crew Cubed desktop app.',
    onlyAdmin: 'Admins only.',
    ok: 'OK',
}

describe('Dept. actions on the phone', () => {
    let alert: jest.SpyInstance
    beforeEach(() => {
        jest.mocked(showActionSheet).mockClear()
        alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    })
    afterEach(() => alert.mockRestore())

    it('offers New Dept., Rename and Delete through the Chief of Staff', () => {
        showDeptActions({ texts, deptId: 'd1', currentName: 'Sales', chiefOfStaff: true, ask: jest.fn() })
        expect(showActionSheet).toHaveBeenCalledWith(expect.objectContaining({ options: ['New Dept.', 'Rename', 'Delete', 'Cancel'] }), expect.any(Function))
        expect(alert).not.toHaveBeenCalled()
    })

    it('without a Chief of Staff says to use the desktop app, and opens nothing', () => {
        const ask = jest.fn()
        showDeptActions({ texts, deptId: 'd1', currentName: 'Sales', chiefOfStaff: false, ask })
        startNewDept({ texts, chiefOfStaff: false, ask })
        expect(showActionSheet).not.toHaveBeenCalled()
        expect(ask).not.toHaveBeenCalled()
        expect(alert).toHaveBeenCalledTimes(2)
        expect(alert).toHaveBeenCalledWith('Sales', 'Use the Crew Cubed desktop app.', [{ text: 'OK' }])
    })

    it('without a Chief of Staff changes Depts. through the service, for admins', () => {
        const service = { admin: true, create: jest.fn(), rename: jest.fn(), remove: jest.fn() }
        const ask = jest.fn()
        showDeptActions({ texts, deptId: 'd1', currentName: 'Sales', chiefOfStaff: false, ask, service })
        const [, select] = jest.mocked(showActionSheet).mock.calls[0]
        select(2)
        const buttons = alert.mock.calls[0][2] as { onPress?: () => void }[]
        buttons[1].onPress?.()
        expect(service.remove).toHaveBeenCalledWith('d1')
        expect(ask).not.toHaveBeenCalled()
    })

    it('tells a member who is not an admin that only an admin can change Depts.', () => {
        const service = { admin: false, create: jest.fn(), rename: jest.fn(), remove: jest.fn() }
        startNewDept({ texts, chiefOfStaff: false, ask: jest.fn(), service })
        expect(alert).toHaveBeenCalledWith('Sales', 'Admins only.', [{ text: 'OK' }])
        expect(service.create).not.toHaveBeenCalled()
    })
})

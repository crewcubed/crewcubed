// [CREW-CUBED] A Personal workspace is led by Butler, and the whole app speaks in the words of a home there.
import { BUTLER_DESCRIPTION, CHIEF_DESCRIPTION } from '@rerun/contracts'

import { messagesFor } from '@/i18n/messages'

const mockStored = new Map<string, string>()
jest.mock('expo-secure-store', () => ({ getItem: (key: string) => mockStored.get(key) ?? null, setItem: (key: string, value: string) => void mockStored.set(key, value) }))
let mockWorkspaceId: number | null = 7

import { renderHook } from '@testing-library/react-native'

import { chiefLabel } from '@/components/ui/ChiefStar'
import { chiefIdOf, withChiefPinned } from './crew-cubed-chief'
import { currentLeadKind, noteLead, resetLeadsForTest, useLeadKind } from './crew-cubed-lead'

const BUTLER = [{ id: 'b', name: 'Jeeves', description: BUTLER_DESCRIPTION }, { id: 'h', name: 'Holly' }]
const CHIEF = [{ id: 'c', name: 'Chief', description: CHIEF_DESCRIPTION }]

describe('who leads the open workspace', () => {
    beforeEach(() => {
        mockStored.clear()
        resetLeadsForTest()
        mockWorkspaceId = 7
    })

    it('is Chief until a crew with Butler is read, per workspace, and is kept on the device', async () => {
        const shown = await renderHook(() => useLeadKind(mockWorkspaceId))
        expect(shown.result.current).toBe('chief')
        noteLead(7, BUTLER)
        await shown.rerender({})
        expect(shown.result.current).toBe('butler')
        expect(currentLeadKind()).toBe('butler')
        expect(JSON.parse(mockStored.get('crewcubed.butler-workspaces')!)).toEqual(['7'])
        mockWorkspaceId = 8
        await shown.rerender({})
        expect(shown.result.current).toBe('chief')
        // A crew with Chief takes it back.
        mockWorkspaceId = 7
        noteLead(7, CHIEF)
        await shown.rerender({})
        expect(shown.result.current).toBe('chief')
        expect(JSON.parse(mockStored.get('crewcubed.butler-workspaces')!)).toEqual([])
    })

    it("names the lead's star for a screen reader", async () => {
        await renderHook(() => useLeadKind(mockWorkspaceId))
        expect([chiefLabel('Chief'), chiefLabel('Ada')]).toEqual(['Chief', 'Ada (Chief)'])
        noteLead(7, BUTLER)
        expect([chiefLabel('Butler'), chiefLabel('Jeeves')]).toEqual(['Butler', 'Jeeves (Butler)'])
    })
})

// Jason, 2026-12-28: Butler is pinned first and starred just like Chief.
describe('Butler on the phone Home', () => {
    it('is pinned first and stays there, also under a name of the family\'s own', () => {
        const calls: string[] = []
        const pins = { pinned: ['h'], pin: (id: string) => calls.push(`pin ${id}`), unpin: (id: string) => calls.push(`unpin ${id}`), reorder: (ids: string[]) => calls.push(`reorder ${ids.join(',')}`) }
        const leadId = chiefIdOf([BUTLER[1], BUTLER[0]])
        expect(leadId).toBe('b')
        const locked = withChiefPinned(pins, leadId)
        expect(locked.pinned).toEqual(['b', 'h'])
        locked.unpin('b')
        locked.reorder(['h', 'b'])
        expect(calls).toEqual(['reorder h'])
    })
})

describe('the texts of a Personal workspace', () => {
    it('say Butler, Home Base and Home Crew, and leave a Work workspace as it was', () => {
        const work = messagesFor('en')
        const home = messagesFor('en', undefined, 'butler')
        expect(work.mobileHq.home.crewHq).toBe('Crew HQ')
        expect(home.mobileHq.home.crewHq).toBe('Home Base')
        expect(home.mobileHq.hq.chiefsOffice).toBe("Butler's Office")
        expect(home.mobileChiefRequests.sheet.title).toBe('Butler Needs Your OK')
        expect(work.mobileChiefRequests.sheet.title).toBe('Chief Needs Your OK')
        expect(JSON.stringify(home)).not.toMatch(/\bChief\b|Crew HQ|Core Crew|\bDepts?\./)
        expect([home.mobileHq.hq.untitledDept, home.mobileHq.hq.noDept, work.mobileHq.hq.untitledDept]).toEqual(['Untitled Wing', 'No Wing', 'Untitled Dept.'])
        expect(messagesFor('en', undefined, 'chief')).toBe(work)
    })
})

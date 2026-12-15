// [CREW-CUBED] Use Template leaves its request in the Chief of Staff's composer, under the key the General reads.
import { draftInChiefGeneral } from '@/components/templates/template-install-draft'

const mockStore = new Map<string, string>()

jest.mock('@/api/foreman', () => ({ fetchForemanConversations: jest.fn() }))
jest.mock('@/data/local-cache', () => ({
    cachedDraft: (workspaceId: number, conversation: string) => {
        const key = `${workspaceId}:${conversation}`
        return { read: () => mockStore.get(key) ?? null, save: (value: string) => mockStore.set(key, value), forget: () => mockStore.delete(key) }
    },
}))

const { fetchForemanConversations } = jest.requireMock('@/api/foreman')
const caller = { accessToken: 'token', workspaceId: 7 }
const REQUEST = 'Please install the "Lead Desk" template for me (lead-desk).'

beforeEach(() => mockStore.clear())

describe('draftInChiefGeneral', () => {
    it("writes the request as the draft of the Chief's General", async () => {
        fetchForemanConversations.mockResolvedValue([{ id: 'thread-1', kind: 'thread' }, { id: 'general-9', kind: 'general' }])
        await draftInChiefGeneral(caller, REQUEST)
        expect(mockStore.get('7:foreman-general-9')).toBe(REQUEST)
    })

    it('keeps it for a General not born yet', async () => {
        fetchForemanConversations.mockResolvedValue([])
        await draftInChiefGeneral(caller, REQUEST)
        expect(mockStore.get('7:foreman-general')).toBe(REQUEST)
    })

    it('adds to what the person was typing, once', async () => {
        fetchForemanConversations.mockResolvedValue([{ id: 'general-9', kind: 'general' }])
        mockStore.set('7:foreman-general-9', 'Also check my calendar')
        await draftInChiefGeneral(caller, REQUEST)
        await draftInChiefGeneral(caller, REQUEST)
        expect(mockStore.get('7:foreman-general-9')).toBe(`Also check my calendar\n\n${REQUEST}`)
    })

    it('fails without writing when the Chief cannot be reached', async () => {
        fetchForemanConversations.mockRejectedValue(new Error('offline'))
        await expect(draftInChiefGeneral(caller, REQUEST)).rejects.toThrow('offline')
        expect(mockStore.size).toBe(0)
    })
})

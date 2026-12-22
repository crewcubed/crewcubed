// [CREW-CUBED] Chief asks an admin on the phone: when the sheet opens, and what a tap may do.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AppState } from 'react-native'

import ChiefRequests, { ARM_MS } from '@/app/chief-requests'
import { answerChiefRequest, fetchChiefRequests, ServiceCallError } from '@/data/crew-cubed-service'
import { ChiefRequestsWatch, PACE } from '@/lib/crew-cubed-chief-requests'

const REQUEST = { id: 'a', kind: 'createMember', title: 'Add Nora to Front Desk', rows: [{ label: 'Name', value: 'Nora', long: false }, { label: 'Instructions', value: 'You answer the phone.', long: true }], note: 'It starts switched on.', askedAt: 1, expiresAt: 2 }
const listOf = (...ids: string[]) => ({ admin: true, workspace: 'The Shop', requests: ids.map(id => ({ ...REQUEST, id, title: `Add ${id}` })) })

const mockPush = jest.fn()
const mockBack = jest.fn()
let mockPath = '/'
let mockRunning = 1
let mockRole = 'admin'
let changed: (state: string) => void = () => {}

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-router', () => ({ router: { push: (href: unknown) => mockPush(href), back: () => mockBack() }, usePathname: () => mockPath }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 't' }, me: { workspace: { id: 7, role: mockRole } } }) }))
jest.mock('@/data/InboxProvider', () => ({ useInbox: () => ({ state: 'ready', items: [], running: mockRunning }) }))
jest.mock('use-intl', () => ({ useTranslations: () => (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key) }))
jest.mock('@/config/crew-cubed-service', () => ({ SERVICE_ORIGIN: 'https://service.test' }))
jest.mock('@/data/crew-cubed-service', () => ({ ...jest.requireActual('@/data/crew-cubed-service'), fetchChiefRequests: jest.fn(), answerChiefRequest: jest.fn() }))

const list = jest.mocked(fetchChiefRequests)
const answer = jest.mocked(answerChiefRequest)
const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))

beforeEach(() => {
    jest.useFakeTimers()
    for (const mock of [list, answer, mockPush, mockBack]) mock.mockReset()
    mockPath = '/'
    mockRunning = 1
    mockRole = 'admin'
    AppState.currentState = 'active'
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
        changed = listener as typeof changed
        return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>
    })
})
afterEach(() => jest.useRealTimers())

describe('watching for a request', () => {
    it('opens the sheet for one, once, and again after a return to the app', async () => {
        list.mockResolvedValue(listOf('a'))
        await render(<ChiefRequestsWatch />)
        await pass(0)
        expect(mockPush).toHaveBeenCalledWith('/chief-requests')
        mockPush.mockReset()
        await pass(PACE.running * 2)
        expect(mockPush).not.toHaveBeenCalled()
        await act(async () => changed('background'))
        const asked = list.mock.calls.length
        await pass(PACE.quiet)
        expect(list.mock.calls).toHaveLength(asked)
        await act(async () => changed('active'))
        await pass(0)
        expect(mockPush).toHaveBeenCalledTimes(1)
    })

    it('never lands on a sheet the person opened, asks seldom while nobody runs, and not at all for a member', async () => {
        list.mockResolvedValue(listOf('b'))
        mockPath = '/settings'
        mockRunning = 0
        const { unmount } = await render(<ChiefRequestsWatch />)
        await pass(PACE.running * 3)
        expect(list).toHaveBeenCalledTimes(1)
        expect(mockPush).not.toHaveBeenCalled()
        await unmount()
        list.mockClear()
        mockRole = 'member'
        await render(<ChiefRequestsWatch />)
        await pass(PACE.quiet * 2)
        expect(list).not.toHaveBeenCalled()
    })
})

const seen = (view: number, content: number, y: number) =>
    act(async () => {
        const scroll = screen.getByTestId('chief-request')
        fireEvent(scroll, 'layout', { nativeEvent: { layout: { height: view } } })
        fireEvent(scroll, 'contentSizeChange', 300, content)
        fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { y }, layoutMeasurement: { height: view }, contentSize: { height: content } } })
    })
const enabled = (label: string) => !screen.getByLabelText(label).props.accessibilityState.disabled

describe('the sheet', () => {
    it('approves only after a moment and the end of the text, and sends the id alone', async () => {
        list.mockResolvedValue({ ...listOf('a'), requests: [REQUEST] })
        answer.mockResolvedValue({ state: 'done', text: 'Nora is in.' })
        await render(<ChiefRequests />)
        await pass(0)
        for (const text of ['Add Nora to Front Desk', 'Nora', 'You answer the phone.']) expect(screen.getByText(text)).toBeTruthy()
        await seen(500, 2_000, 0)
        await pass(ARM_MS)
        expect([enabled('approve'), enabled('decline')]).toEqual([false, true])
        await seen(500, 2_000, 1_500)
        expect(enabled('approve')).toBe(true)
        await act(async () => fireEvent.press(screen.getByLabelText('approve')))
        await pass(0)
        expect(answer.mock.calls).toEqual([[{ accessToken: 't', workspaceId: 7 }, 'a', 'approve']])
        expect(screen.getByText('Nora is in.')).toBeTruthy()
    })

    it('does nothing for a tap right as it opens', async () => {
        list.mockResolvedValue(listOf('a'))
        await render(<ChiefRequests />)
        await pass(0)
        await seen(500, 400, 0)
        expect([enabled('approve'), enabled('decline')]).toEqual([false, false])
        await pass(ARM_MS)
        expect([enabled('approve'), enabled('decline')]).toEqual([true, true])
    })

    it("says the service's reason and stays, and says it does not know after silence", async () => {
        list.mockResolvedValue(listOf('a'))
        answer.mockRejectedValueOnce(new ServiceCallError('Nothing changed. Try again.', 'hubUnavailable')).mockRejectedValueOnce(new TypeError('Network request failed'))
        await render(<ChiefRequests />)
        await pass(0)
        await seen(500, 400, 0)
        await pass(ARM_MS)
        await act(async () => fireEvent.press(screen.getByLabelText('approve')))
        await pass(0)
        expect(screen.getByText('Nothing changed. Try again.')).toBeTruthy()
        await act(async () => fireEvent.press(screen.getByLabelText('approve')))
        await pass(0)
        expect(screen.getByText('noAnswer')).toBeTruthy()
    })

    it('goes on to the next one, and declines all', async () => {
        list.mockResolvedValue(listOf('a', 'b'))
        answer.mockResolvedValue({ state: 'declined', text: 'Declined. Nothing changed.' })
        await render(<ChiefRequests />)
        await pass(ARM_MS)
        await act(async () => fireEvent.press(screen.getByLabelText('decline')))
        await pass(0)
        expect(screen.getByText('next')).toBeTruthy()
        list.mockResolvedValue(listOf('b', 'c'))
        await act(async () => fireEvent.press(screen.getByLabelText('next')))
        await pass(ARM_MS)
        expect(screen.getByText('Add b')).toBeTruthy()
        await act(async () => fireEvent.press(screen.getByLabelText('declineAll')))
        await pass(0)
        expect(answer.mock.calls.map(([, id, how]) => `${how} ${id}`)).toEqual(['decline a', 'decline b', 'decline c'])
        expect(mockBack).toHaveBeenCalled()
    })

    it('stays with the reason when one of Decline All failed, and closes nothing once it is closed itself', async () => {
        list.mockResolvedValue(listOf('a', 'b'))
        answer.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValue({ state: 'declined', text: 'Declined.' })
        const { unmount } = await render(<ChiefRequests />)
        await pass(ARM_MS)
        await act(async () => fireEvent.press(screen.getByLabelText('declineAll')))
        await pass(0)
        expect(mockBack).not.toHaveBeenCalled()
        expect(screen.getByText('loadFailed')).toBeTruthy()
        answer.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve({ state: 'declined', text: 'Declined.' }), 500)))
        await act(async () => fireEvent.press(screen.getByLabelText('declineAll')))
        await unmount()
        await pass(500)
        expect(mockBack).not.toHaveBeenCalled()
    })
})

import { act, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

import type { FirstOpenUpdate as Gate } from '@/lib/crew-cubed-first-open'

const mockUpdates = { isEnabled: true, isEmbeddedLaunch: true, updateId: 'build-93', isUpdatePending: false, isStartupProcedureRunning: true, reloadAsync: jest.fn() }
const mockPush = { opened: null as object | null, arrive: () => {} }
const mockAuth = { getSession: jest.fn(), stopAutoRefresh: jest.fn(), startAutoRefresh: jest.fn() }
const mockDisk = { mark: null as string | null, broken: false }

jest.mock('expo-updates', () => ({
    get isEnabled() {
        return mockUpdates.isEnabled
    },
    get isEmbeddedLaunch() {
        return mockUpdates.isEmbeddedLaunch
    },
    get updateId() {
        return mockUpdates.updateId
    },
    useUpdates: () => ({ isUpdatePending: mockUpdates.isUpdatePending, isStartupProcedureRunning: mockUpdates.isStartupProcedureRunning }),
    reloadAsync: (options: unknown) => mockUpdates.reloadAsync(options),
}))
jest.mock('expo-notifications', () => ({
    getLastNotificationResponse: () => mockPush.opened,
    addNotificationResponseReceivedListener: (listener: () => void) => {
        mockPush.arrive = listener
        return { remove: () => {} }
    },
}))
jest.mock('@/auth/supabase', () => ({
    supabase: { auth: { getSession: () => mockAuth.getSession(), stopAutoRefresh: () => mockAuth.stopAutoRefresh(), startAutoRefresh: () => mockAuth.startAutoRefresh() } },
}))
jest.mock('expo-file-system', () => ({
    Paths: { document: 'document' },
    File: class {
        get exists() {
            if (mockDisk.broken) throw new Error('disk')
            return mockDisk.mark !== null
        }
        textSync = () => mockDisk.mark
        write = (text: string) => void (mockDisk.mark = text)
    },
}))

let FirstOpenUpdate: typeof Gate
// Loaded again for each case: it reads the push that opened the app as it loads.
const load = () => {
    const react = jest.requireActual<object>('react')
    jest.isolateModules(() => {
        jest.doMock('react', () => react)
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        FirstOpenUpdate = (require('@/lib/crew-cubed-first-open') as { FirstOpenUpdate: typeof Gate }).FirstOpenUpdate
    })
}
const app = () => (
    <FirstOpenUpdate>
        <Text>Home</Text>
    </FirstOpenUpdate>
)
const opened = () => screen.queryByText('Home') !== null

beforeEach(() => {
    jest.useFakeTimers()
    Object.assign(mockUpdates, { isEnabled: true, isEmbeddedLaunch: true, updateId: 'build-93', isUpdatePending: false, isStartupProcedureRunning: true, reloadAsync: jest.fn(() => Promise.resolve()) })
    Object.assign(mockDisk, { mark: null, broken: false })
    mockPush.opened = null
    Object.assign(mockAuth, { getSession: jest.fn(() => Promise.resolve()), stopAutoRefresh: jest.fn(() => Promise.resolve()), startAutoRefresh: jest.fn() })
    load()
})
afterEach(() => jest.useRealTimers())

describe('the first open of a build', () => {
    it('waits for the latest code, then restarts on it without showing the old one', async () => {
        const view = await render(app())
        expect(opened()).toBe(false)
        mockUpdates.isUpdatePending = true
        await view.rerender(app())
        // What Android says once the restart is on its way.
        Object.assign(mockUpdates, { isUpdatePending: false, isStartupProcedureRunning: false })
        await view.rerender(app())
        expect(mockUpdates.reloadAsync).toHaveBeenCalledTimes(1)
        expect(mockUpdates.reloadAsync).toHaveBeenCalledWith({ reloadScreenOptions: { backgroundColor: '#f8f8f8', spinner: { enabled: false } } })
        expect(opened()).toBe(false)
    })

    it('opens at once when there is nothing newer', async () => {
        const view = await render(app())
        mockUpdates.isStartupProcedureRunning = false
        await view.rerender(app())
        expect(opened()).toBe(true)
        expect(mockUpdates.reloadAsync).not.toHaveBeenCalled()
    })

    it('opens after five seconds on a slow connection, and never restarts under the person', async () => {
        const view = await render(app())
        await act(async () => jest.advanceTimersByTime(4_900))
        expect(opened()).toBe(false)
        await act(async () => jest.advanceTimersByTime(200))
        expect(opened()).toBe(true)
        mockUpdates.isUpdatePending = true
        await view.rerender(app())
        expect(mockUpdates.reloadAsync).not.toHaveBeenCalled()
    })

    it.each([
        ['is refused', () => Promise.reject(new Error('no'))],
        ['never comes', () => Promise.resolve()],
    ])('opens when the restart %s', async (_, reload) => {
        mockUpdates.reloadAsync = jest.fn(reload)
        mockUpdates.isUpdatePending = true
        await render(app())
        await act(async () => jest.advanceTimersByTime(3_100))
        expect(opened()).toBe(true)
        expect(mockAuth.startAutoRefresh).toHaveBeenCalledTimes(1)
    })

    it('lets the session finish refreshing before it restarts', async () => {
        let refreshed = () => {}
        mockAuth.getSession = jest.fn(() => new Promise<void>(resolve => (refreshed = resolve)))
        mockUpdates.isUpdatePending = true
        await render(app())
        expect(mockUpdates.reloadAsync).not.toHaveBeenCalled()
        await act(async () => refreshed())
        expect(mockUpdates.reloadAsync).toHaveBeenCalledTimes(1)
    })

    it('opens as it is when the session is not settled in time', async () => {
        let refreshed = () => {}
        mockAuth.getSession = jest.fn(() => new Promise<void>(resolve => (refreshed = resolve)))
        mockUpdates.isUpdatePending = true
        await render(app())
        await act(async () => jest.advanceTimersByTime(5_100))
        expect(opened()).toBe(true)
        await act(async () => refreshed())
        expect(mockUpdates.reloadAsync).not.toHaveBeenCalled()
    })

    it('neither waits nor restarts when a push opened the app', async () => {
        mockPush.opened = {}
        load()
        mockUpdates.isUpdatePending = true
        await render(app())
        expect(opened()).toBe(true)
        expect(mockUpdates.reloadAsync).not.toHaveBeenCalled()
        expect(mockDisk.mark).toBeNull()
    })

    it('opens at once when a push is tapped during the wait', async () => {
        await render(app())
        await act(async () => mockPush.arrive())
        expect(opened()).toBe(true)
    })

    it('waits once a build, and again for the next one', async () => {
        const first = await render(app())
        await first.unmount()
        const second = await render(app())
        expect(opened()).toBe(true)
        await second.unmount()
        mockUpdates.updateId = 'build-94'
        await render(app())
        expect(opened()).toBe(false)
    })

    it.each([
        ['already runs a downloaded update', () => (mockUpdates.isEmbeddedLaunch = false)],
        ['has no updates, as in development', () => (mockUpdates.isEnabled = false)],
        ['cannot remember that it waited', () => (mockDisk.broken = true)],
    ])('does not wait when the app %s', async (_, given) => {
        given()
        await render(app())
        expect(opened()).toBe(true)
    })
})

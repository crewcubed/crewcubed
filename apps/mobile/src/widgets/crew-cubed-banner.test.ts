import { act, renderHook } from '@testing-library/react-native'
import { AppState } from 'react-native'

import { sendCrewActivity, useBannerOnPush } from './crew-cubed-banner'
import type { CrewWidgetProps } from './crew-props'
import { syncCrewActivity } from './live-activity'

const mockPush = { on: null as boolean | null, tell: () => {} }
jest.mock('@/notifications/push', () => ({
    pushSyncSnapshot: () => ({ on: mockPush.on }),
    subscribePushSync: (listener: () => void) => {
        mockPush.tell = listener
        return () => {
            mockPush.tell = () => {}
        }
    },
}))
jest.mock('./live-activity', () => ({ syncCrewActivity: jest.fn(async () => {}) }))

const sync = jest.mocked(syncCrewActivity)
const crew = { headline: 'Scott asks' } as CrewWidgetProps
let changed: (state: 'active' | 'inactive') => void = () => {}

const phone = (state: 'active' | 'inactive') => {
    AppState.currentState = state
    changed(state)
}
const turn = (on: boolean | null) =>
    act(async () => {
        mockPush.on = on
        mockPush.tell()
    })
const open = (current: CrewWidgetProps | null = crew) => renderHook(() => useBannerOnPush({ current }))

beforeEach(() => {
    sync.mockReset().mockResolvedValue(undefined)
    mockPush.on = null
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
        changed = listener as typeof changed
        return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>
    })
    AppState.currentState = 'active'
})
afterEach(() => jest.restoreAllMocks())

test('notifications turned on send the crew at once, and only once', async () => {
    await open()
    await turn(true)
    await turn(true)
    expect(sync.mock.calls).toEqual([[crew]])
})

test('behind the question of the system, the crew waits for the app to be active again', async () => {
    await open()
    phone('inactive')
    await turn(true)
    expect(sync).not.toHaveBeenCalled()
    await act(async () => phone('active'))
    expect(sync).toHaveBeenCalledTimes(1)
    await act(async () => phone('active'))
    expect(sync).toHaveBeenCalledTimes(1)
})

test('notifications turned off, or a crew not read yet, send nothing', async () => {
    mockPush.on = true
    await open()
    await turn(false)
    expect(sync).not.toHaveBeenCalled()
    await open(null)
    await turn(true)
    expect(sync).not.toHaveBeenCalled()
})

test('two crews sent together go one after the other, a failure included', async () => {
    let finish = () => {}
    sync.mockImplementationOnce(() => new Promise((_, reject) => (finish = () => reject(new Error('no')))))
    const first = sendCrewActivity(crew)
    const second = sendCrewActivity(crew)
    await Promise.resolve()
    await Promise.resolve()
    expect(sync).toHaveBeenCalledTimes(1)
    finish()
    await Promise.all([first, second])
    expect(sync).toHaveBeenCalledTimes(2)
})

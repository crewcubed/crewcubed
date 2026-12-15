import { act, render } from '@testing-library/react-native'
import { AppState } from 'react-native'

import { hqFixture } from './fixture'
import { HqScreen } from './HqScreen'

let mockReducedMotion = false
const mockStyleKeys = new Set<string>()
const mockCalls: string[] = []

jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: null, me: null }) }))
jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }))
jest.mock('@/lib/in-app-browser', () => ({ openInAppBrowser: jest.fn() }))
jest.mock('react-native-reanimated', () => {
    const mock = require('react-native-reanimated/mock')
    return {
        ...mock,
        useReducedMotion: () => mockReducedMotion,
        useAnimatedStyle: (updater: () => Record<string, unknown>) => {
            const style = updater()
            for (const key of Object.keys(style)) mockStyleKeys.add(key)
            return style
        },
    }
})
jest.mock('@rerun/contracts', () => {
    const actual = jest.requireActual('@rerun/contracts')
    return {
        ...actual,
        hqStep: (...args: unknown[]) => {
            mockCalls.push('step')
            return actual.hqStep(...args)
        },
    }
})
jest.mock('./driver', () => {
    const actual = jest.requireActual('./driver')
    return {
        phoneDriver: (options: unknown) => {
            const driver = actual.phoneDriver(options)
            for (const name of ['move', 'pose', 'emote', 'place'] as const) {
                const original = driver[name]
                driver[name] = (...args: unknown[]) => {
                    mockCalls.push(name)
                    return original(...args)
                }
            }
            return driver
        },
    }
})

async function play(seconds: number) {
    const { coworkers, boxes } = hqFixture(8, 60)
    const idle = coworkers.map(coworker => ({ ...coworker, status: 'idle' as const, paused: false }))
    const screen = await render(<HqScreen workspaceName="Acme" workspaceId={1} coworkers={idle} boxes={boxes} chiefOfStaff chiefRunning={false} healthy covered={null} topInset={0} bottomInset={0} pinned={[]} onOpen={jest.fn()} onOpenForeman={jest.fn()} />)
    await act(async () => {
        jest.advanceTimersByTime(seconds * 1000)
    })
    return screen
}

describe('Crew HQ driver on the phone', () => {
    beforeEach(() => {
        Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true })
        jest.useFakeTimers()
        mockStyleKeys.clear()
        mockCalls.length = 0
    })
    afterEach(() => {
        jest.useRealTimers()
        mockReducedMotion = false
    })

    it('animates only transform and opacity', async () => {
        await play(90)
        expect(mockCalls).toContain('move')
        expect(mockCalls).toContain('pose')
        expect([...mockStyleKeys].sort()).toEqual(['opacity', 'transform'])
    })

    it('keeps everyone at their desk under reduced motion', async () => {
        mockReducedMotion = true
        await play(90)
        expect(mockCalls.length).toBeGreaterThan(0)
        expect(mockCalls.filter(call => call !== 'step')).toEqual([])
    })
})

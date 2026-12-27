import { act, renderHook } from '@testing-library/react-native'
import { useState } from 'react'

import { useBoardWithPins, useServicePins } from './crew-cubed-pins'

const mockDisk = new Map<string, string>()
const mockService = { answer: (_list: { pins: string[]; version: number }) => {}, fail: () => {}, calls: 0 }
const mockWho = { userId: 'jo' }

jest.mock('@/config/crew-cubed-service', () => ({ SERVICE_ORIGIN: 'https://service.test' }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token', user: { id: mockWho.userId } }, me: { workspace: { id: 7 } } }) }))
jest.mock('./crew-cubed-service', () => ({
    ServiceCallError: class extends Error {},
    callService: () => {
        mockService.calls++
        return new Promise((resolve, reject) => {
            mockService.answer = resolve
            mockService.fail = () => reject(new Error('down'))
        })
    },
}))
jest.mock('expo-file-system', () => ({
    Paths: { document: 'document' },
    Directory: class {
        create() {}
    },
    File: class {
        name: string
        constructor(_folder: unknown, name: string) {
            this.name = name
        }
        get exists() {
            return mockDisk.has(this.name)
        }
        textSync() {
            return mockDisk.get(this.name)
        }
        write(text: string) {
            mockDisk.set(this.name, text)
        }
    },
}))

const reload = () => {}
const ready = { state: 'ready' as const, reload }

// What Home draws: whether its rows show, and the pins it has at that moment.
function useHome() {
    const [pinned, setPinned] = useState<string[]>([])
    const board = useBoardWithPins(ready)
    const pins = useServicePins({ pinned, pin: () => {}, unpin: () => {}, reorder: setPinned }, 'chief')
    return { state: board.state, pinned: pins.pinned }
}

let seen: { state: string; pinned: string[] }[] = []
const open = () =>
    renderHook(() => {
        const home = useHome()
        seen.push(home)
        return home
    })

let person = 0
beforeEach(() => {
    jest.useFakeTimers()
    mockDisk.clear()
    mockService.calls = 0
    mockWho.userId = `person-${++person}`
    seen = []
})
afterEach(() => jest.useRealTimers())

test('the first open keeps the loading rows until the saved pins are there', async () => {
    const { result } = await open()
    expect(result.current.state).toBe('loading')

    await act(async () => mockService.answer({ pins: ['scott', 'aaron'], version: 3 }))

    expect(result.current).toEqual({ state: 'ready', pinned: ['scott', 'aaron'] })
    expect(seen.filter(home => home.state === 'ready' && home.pinned.length === 0)).toEqual([])
})

test('a slow service holds the first open for 2.5 seconds, not longer', async () => {
    const { result } = await open()
    await act(async () => jest.advanceTimersByTime(2_400))
    expect(result.current.state).toBe('loading')
    await act(async () => jest.advanceTimersByTime(200))
    expect(result.current.state).toBe('ready')

    await act(async () => mockService.answer({ pins: ['scott'], version: 1 }))
    expect(result.current).toEqual({ state: 'ready', pinned: ['scott'] })
})

test('a service that fails opens at once', async () => {
    const { result } = await open()
    await act(async () => mockService.fail())
    expect(result.current.state).toBe('ready')
})

test('a phone that read the saved pins before never waits', async () => {
    mockDisk.set(`7-${mockWho.userId}.json`, JSON.stringify({ merged: true, unsaved: [] }))
    await open()
    expect(seen.every(home => home.state === 'ready')).toBe(true)
    expect(mockService.calls).toBe(1)
})

test('a crew list that is still loading or failed is left as it is', async () => {
    const failed = { state: 'error' as const, reload }
    const { result } = await renderHook(() => useBoardWithPins(failed))
    expect(result.current).toBe(failed)
})

import { act, render } from '@testing-library/react-native'

import RewindScreen from '@/app/rewind'

const mockPostMessage = jest.fn()
const mockWebProps: { onLoadEnd?: () => void } = {}
const mockView = { year: { year: 2026 }, brand: { name: 'Crew Cubed' }, shareUrl: null }

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('react-native-webview', () => {
    const { forwardRef, useImperativeHandle } = jest.requireActual('react')
    return {
        WebView: forwardRef((props: { onLoadEnd?: () => void }, ref: unknown) => {
            useImperativeHandle(ref, () => ({ postMessage: mockPostMessage }))
            mockWebProps.onLoadEnd = props.onLoadEnd
            return null
        }),
    }
})
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ me: { workspace: { id: 1 } } }) }))
jest.mock('@/auth/useCaller', () => ({ useCaller: () => ({ accessToken: 'token', workspaceId: 1 }) }))
jest.mock('@/rewind/latest', () => ({ keptRewind: () => mockView, keepRewind: () => {} }))

// [CREW-CUBED] Android loses the year handed before the page loads: it is sent again once loaded.
describe('the Rewind screen', () => {
    beforeEach(() => {
        jest.useFakeTimers()
        mockPostMessage.mockClear()
    })
    afterEach(() => jest.useRealTimers())

    it('sends the year to the page again once it has loaded, a few times', async () => {
        await render(<RewindScreen />)
        expect(mockPostMessage).not.toHaveBeenCalled()
        act(() => mockWebProps.onLoadEnd?.())
        act(() => jest.runAllTimers())
        expect(mockPostMessage.mock.calls.length).toBeGreaterThan(1)
        expect(JSON.parse(mockPostMessage.mock.calls[0][0])).toEqual({ year: mockView.year, brand: mockView.brand, shared: false })
    })
})

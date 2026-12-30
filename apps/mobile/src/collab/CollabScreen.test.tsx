// [CREW-CUBED] The Crew Collab tab on the phone: the ticket, the notices, links, the back button and signing out.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BackHandler, Linking, Platform } from 'react-native'

import { useCollabDoor } from '@/collab/door'
import { CollabScreen } from '@/collab/CollabScreen'
import { I18nProvider } from '@/i18n/I18nProvider'

const COLLAB = 'https://collab.example'
const TICKET = 'T'.repeat(43)

jest.mock('@/config/crew-cubed-collab', () => ({ COLLAB_ORIGIN: 'https://collab.example' }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
const mockStored = new Map<string, string>()
jest.mock('expo-secure-store', () => ({ getItem: (key: string) => mockStored.get(key) ?? null, setItemAsync: async (key: string, value: string) => void mockStored.set(key, value) }))
jest.mock('@/auth/secure-storage', () => ({ KEYCHAIN: {} }))
let mockFocused = true
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }))
let mockAuth: { session: { access_token: string } | null; me: { user: { id: string }; workspace: { id: number } } | null } = { session: null, me: null }
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => mockAuth }))
const mockSaved = jest.fn(async (_caller: null, _url: string, name: string) => `file:///cache/${name}`)
jest.mock('@/api/files', () => ({ cachedFile: (...args: [null, string, string]) => mockSaved(...args) }))
const mockShare = jest.fn(async (_uri: string) => {})
jest.mock('expo-sharing', () => ({ shareAsync: (uri: string) => mockShare(uri) }))
type Page = Record<string, never> & { source: { uri: string; headers: Record<string, string> }; onShouldStartLoadWithRequest: (request: object) => boolean; onNavigationStateChange: (state: object) => void; onHttpError: (event: object) => void; onError: () => void; onMessage: (event: object) => void; onRenderProcessGone: () => void }
let mockPage: Page | null = null
const mockGoBack = jest.fn()
jest.mock('react-native-webview', () => {
    const { useImperativeHandle } = jest.requireActual('react')
    const { View: MockView } = jest.requireActual('react-native')
    return {
        WebView: ({ ref, ...props }: { ref: unknown }) => {
            useImperativeHandle(ref, () => ({ goBack: mockGoBack, reload: jest.fn() }))
            mockPage = props as unknown as Page
            return <MockView testID="collab-page" />
        },
    }
})

const encode = (value: object) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
let made = 0
const token = (session = 'session-of-ann-1') => `${encode({ alg: 'none' })}.${encode({ sub: 'ann', session_id: session, exp: Math.floor(Date.now() / 1000) + 3600, n: ++made })}.sig`

let calls: { method: string; headers: Record<string, string> }[] = []
let replies: Partial<Record<string, number>> = {}
const methods = () => calls.map(call => call.method).join(' ')

function Tabs() {
    const allowed = useCollabDoor()
    return allowed ? <CollabScreen origin={COLLAB} /> : null
}
const app = () => (
    <I18nProvider>
        <Tabs />
    </I18nProvider>
)
const settle = () => act(async () => void (await new Promise(done => setTimeout(done, 20))))

beforeEach(() => {
    calls = []
    replies = {}
    mockPage = null
    mockFocused = true
    jest.clearAllMocks()
    mockAuth = { session: { access_token: token() }, me: { user: { id: 'ann' }, workspace: { id: 7 } } }
    globalThis.fetch = jest.fn(async (_url: string, init: { method: string; headers: Record<string, string> }) => {
        calls.push(init)
        const status = replies[init.method] ?? 200
        const until = Date.now() + 3_600_000
        return { status, json: async () => (init.method === 'POST' ? { ticket: TICKET, until } : init.method === 'PUT' ? { open: calls.some(call => call.method === 'POST'), until } : { ok: true }) }
    }) as unknown as typeof fetch
})

async function opened() {
    const view = await render(app())
    await settle()
    return view
}

describe('the Collab tab', () => {
    it('opens with the ticket as a header, never in the address, and never gives the page the token', async () => {
        await opened()
        expect(methods()).toBe('PUT POST')
        expect(mockPage!.source).toEqual({ uri: `${COLLAB}/api/app/open`, headers: { 'x-collab-ticket': TICKET } })
        expect(JSON.stringify(mockPage)).not.toContain(mockAuth.session!.access_token)
        expect(calls[1]!.headers).toMatchObject({ authorization: `Bearer ${mockAuth.session!.access_token}`, 'x-workspace-id': '7' })
    })

    it('asks nothing while signed out', async () => {
        mockAuth = { session: null, me: null }
        await opened()
        expect(calls).toEqual([])
        expect(screen.queryByTestId('collab-page')).toBeNull()
    })

    it('does not show for somebody who may not use it', async () => {
        replies = { PUT: 403 }
        await opened()
        expect(methods()).toBe('PUT')
        expect(screen.queryByTestId('collab-page')).toBeNull()
    })

    it.each([
        [401, /Sign out of Crew Cubed/],
        [429, /Too many tries/],
        [503, /can’t be reached/],
    ])('says so in plain words after a %i, with a button to try again', async (status, words) => {
        replies = { POST: status }
        await opened()
        expect(screen.getByText(words)).toBeTruthy()
        replies = {}
        await fireEvent.press(screen.getByLabelText('Try again'))
        await settle()
        expect(screen.getByTestId('collab-page')).toBeTruthy()
    })

    it('says so when the page does not load, and takes one new ticket when it asks to sign in', async () => {
        await opened()
        await act(async () => mockPage!.onNavigationStateChange({ url: `${COLLAB}/signin`, canGoBack: false }))
        await settle()
        expect(methods()).toBe('PUT POST POST')
        await act(async () => mockPage!.onHttpError({ nativeEvent: { url: `${COLLAB}/api/app/open`, statusCode: 401 } }))
        await settle()
        expect(methods()).toBe('PUT POST POST')
        expect(screen.getByText(/didn’t open/)).toBeTruthy()
        await fireEvent.press(screen.getByLabelText('Try again'))
        await settle()
        await act(async () => mockPage!.onError())
        expect(screen.getByText(/can’t be reached/)).toBeTruthy()
    })

    it('keeps the page on Collab, sends links out to the phone and saves files', async () => {
        const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
        await opened()
        const go = (url: string, isTopFrame = true) => mockPage!.onShouldStartLoadWithRequest({ url, isTopFrame })
        expect(go(`${COLLAB}/rooms/1`)).toBe(true)
        expect(go('https://news.example/')).toBe(false)
        expect(open).toHaveBeenCalledWith('https://news.example/')
        expect(go('https://news.example/', false)).toBe(false)
        expect(go(`${COLLAB}/api/files/1?save`)).toBe(true)
        expect(go('https://storage.example/notes.txt?sig=1')).toBe(false)
        await settle()
        expect(mockSaved).toHaveBeenCalledWith(null, 'https://storage.example/notes.txt?sig=1', 'notes.txt')
        expect(mockShare).toHaveBeenCalledWith('file:///cache/notes.txt')
        expect(open).toHaveBeenCalledTimes(1)
    })

    it('shows the page at once to somebody it knows, and says so when Collab can’t be asked', async () => {
        const first = await opened()
        await first.unmount()
        await settle()
        calls = []
        replies = { PUT: 503 }
        await opened()
        expect(methods()).toBe('PUT')
        expect(screen.getByText(/can’t be reached/)).toBeTruthy()
        replies = {}
        await fireEvent.press(screen.getByLabelText('Try again'))
        await settle()
        expect(screen.getByTestId('collab-page')).toBeTruthy()
    })

    it('forgets them when Collab says no', async () => {
        const first = await opened()
        await first.unmount()
        await settle()
        replies = { PUT: 403 }
        await opened()
        expect([...mockStored.values()]).toEqual(['[]'])
        expect(screen.queryByTestId('collab-page')).toBeNull()
    })

    it('leaves another website that got in, once with a new ticket and then for good', async () => {
        await opened()
        await act(async () => mockPage!.onNavigationStateChange({ url: 'https://news.example/', canGoBack: true }))
        await settle()
        expect(methods()).toBe('PUT POST POST')
        await act(async () => mockPage!.onNavigationStateChange({ url: `${COLLAB}.evil.example/`, canGoBack: true }))
        await settle()
        expect(methods()).toBe('PUT POST POST')
        expect(screen.queryByTestId('collab-page')).toBeNull()
    })

    it('does not take ticket after ticket for a page that keeps crashing', async () => {
        await opened()
        for (let crash = 0; crash < 4; crash++) {
            await act(async () => mockPage!.onRenderProcessGone())
            await settle()
        }
        expect(methods()).toBe('PUT POST POST')
        expect(screen.getByLabelText('Try again')).toBeTruthy()
    })

    it('opens the links the page hands over, and nothing else', async () => {
        const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
        await opened()
        open.mockClear()
        for (const data of ['https://news.example/', 'crewcubed://chat/1', 'javascript:alert(1)', `${COLLAB}/rooms/1`, 'hello']) mockPage!.onMessage({ nativeEvent: { data } })
        expect(open.mock.calls).toEqual([['https://news.example/']])
    })

    it('goes back in the page with Android’s back button', async () => {
        const listen = jest.spyOn(BackHandler, 'addEventListener')
        await opened()
        const before = listen.mock.calls.length
        await act(async () => mockPage!.onNavigationStateChange({ url: `${COLLAB}/rooms/1`, canGoBack: true }))
        const handler = listen.mock.calls[before]![1] as () => boolean
        expect(handler()).toBe(true)
        expect(mockGoBack).toHaveBeenCalled()
    })

    it('leaves nothing on an iPhone, and other web views alone on Android', async () => {
        await opened()
        expect((mockPage as unknown as { incognito: boolean }).incognito).toBe(Platform.OS === 'ios')
    })

    it('closes the page and tells Collab when they sign out, with the token they had', async () => {
        const view = await opened()
        const had = mockAuth.session!.access_token
        mockAuth = { session: null, me: null }
        await view.rerender(app())
        await settle()
        expect(methods()).toBe('PUT POST DELETE')
        expect(calls[2]!.headers.authorization).toBe(`Bearer ${had}`)
        expect(screen.queryByTestId('collab-page')).toBeNull()
    })

    it('tells Collab too when the whole signed-in app goes away at once', async () => {
        const view = await opened()
        await view.unmount()
        await settle()
        expect(methods()).toBe('PUT POST DELETE')
    })

    it('closes one workspace before it asks for the next', async () => {
        const view = await opened()
        mockAuth = { ...mockAuth, me: { user: { id: 'ann' }, workspace: { id: 8 } } }
        await view.rerender(app())
        await settle()
        expect(calls.map(call => `${call.method} ${call.headers['x-workspace-id']}`).slice(0, 5)).toEqual(['PUT 7', 'POST 7', 'DELETE 7', 'PUT 8', 'POST 8'])
    })
})

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { OtherWorkspaceItem, otherWorkspaceLine } from '@/components/home/OtherWorkspaceItem'
import { promptText } from '@/components/ui/system-dialogs'
import { forgetOtherWorkspaces, POLL_MS } from '@/data/crew-cubed-other-workspace'
import { messagesFor } from '@/i18n/messages'

const mockAuth = { role: 'admin' as string, switchWorkspace: jest.fn() }
jest.mock('@/auth/AuthProvider', () => ({
    useAuth: () => ({ session: { access_token: 'token' }, me: { workspace: { id: 7, role: mockAuth.role } }, switchWorkspace: mockAuth.switchWorkspace }),
}))
jest.mock('@/config/crew-cubed-service', () => ({ ...jest.requireActual('@/config/crew-cubed-service'), SERVICE_ORIGIN: 'https://s.test' }))
jest.mock('@/components/ui/system-dialogs', () => ({ promptText: jest.fn() }))
jest.mock('@/components/ui/NativeMenu', () => {
    const { Pressable, Text } = jest.requireActual('react-native')
    return {
        MenuItem: ({ label, subtitle, disabled, onPress }: { label: string; subtitle?: string; disabled?: boolean; onPress: () => void }) => (
            <Pressable onPress={onPress} disabled={disabled} accessibilityState={{ disabled: !!disabled }}>
                <Text>{label}</Text>
                {subtitle ? <Text>{subtitle}</Text> : null}
            </Pressable>
        ),
    }
})
const mockTexts = (lead: 'chief' | 'butler') => (messagesFor('en', 'crewCubed', lead) as unknown as { mobileOtherWorkspace: Record<string, Record<string, string>> }).mobileOtherWorkspace
let mockLead: 'chief' | 'butler' = 'chief'
jest.mock('use-intl', () => ({
    useTranslations: () => (key: string, values: Record<string, string> = {}) => {
        const [group, name] = key.split('.') as [string, string]
        return mockTexts(mockLead)[group]![name]!.replace(/\{(\w+)\}/g, (_, word: string) => values[word] ?? '')
    },
}))

const t = (key: string, values: Record<string, string> = {}) => {
    const [group, name] = key.split('.') as [string, string]
    return mockTexts('chief')[group]![name]!.replace(/\{(\w+)\}/g, (_, word: string) => values[word] ?? '')
}

// The service's answer lands a few turns after the clock stops: the clock is moved once more so it lands inside `act`.
const settle = async (ms: number) => {
    await jest.advanceTimersByTimeAsync(ms)
    for (let turn = 0; turn < 5; turn++) await jest.advanceTimersByTimeAsync(1)
}
const tick = (ms: number) => act(() => settle(ms))

describe("the line that turns on the plan's other workspace", () => {
    let answersQueue: object[]
    let calls: { url: string; method: string; body?: unknown }[]
    const asked = () => jest.mocked(promptText).mock.calls.at(-1)![0]
    let alert: jest.SpyInstance
    beforeEach(() => {
        jest.useFakeTimers()
        forgetOtherWorkspaces()
        mockAuth.role = 'admin'
        mockAuth.switchWorkspace.mockClear()
        jest.mocked(promptText).mockClear()
        mockLead = 'chief'
        answersQueue = []
        calls = []
        alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
        globalThis.fetch = jest.fn(async (url: string, init?: RequestInit) => {
            calls.push({ url, method: init?.method ?? 'GET', ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) })
            const next = answersQueue.length > 1 ? answersQueue.shift()! : answersQueue[0]!
            return new Response(JSON.stringify(next), { status: 200 })
        }) as unknown as typeof fetch
    })
    afterEach(async () => {
        // Unmounted before what the lines share is forgotten, so no line of this test asks again in the next one.
        await cleanup()
        forgetOtherWorkspaces()
        jest.useRealTimers()
        jest.restoreAllMocks()
    })

    it('says nothing unless there is one to turn on or one on its way', () => {
        expect(otherWorkspaceLine(null, t)).toBeNull()
        expect(otherWorkspaceLine({ state: 'unavailable' }, t)).toBeNull()
        expect(otherWorkspaceLine({ kind: 'work', other: 'personal', state: 'unavailable' }, t)).toBeNull()
        expect(otherWorkspaceLine({ kind: 'work', other: 'personal', state: 'ready', workspaceId: 9 }, t)).toBeNull()
        expect(otherWorkspaceLine({ kind: 'work', other: 'personal', state: 'none' }, t)).toEqual({ label: 'Turn On Personal', subtitle: 'Included in your plan', disabled: false })
        expect(otherWorkspaceLine({ kind: 'personal', other: 'work', state: 'making' }, t)).toEqual({ label: 'Setting Up Work…', disabled: true })
    })

    it('keeps the lead of the other workspace in its words, whichever workspace is open', () => {
        // In a Personal workspace the app's words are the home ones; these must not turn Chief into Butler.
        const home = JSON.stringify(mockTexts('butler'))
        expect(home).toBe(JSON.stringify(mockTexts('chief')))
        expect(home).not.toMatch(/Chief|Butler|Crew HQ|Home Base|Core Crew|Dept\./)
    })

    it('draws nothing for somebody who is not an admin, and asks the service nothing', async () => {
        mockAuth.role = 'member'
        answersQueue = [{ kind: 'work', other: 'personal', state: 'none', lead: 'Butler', dept: 'Home Base' }]
        await render(<OtherWorkspaceItem />)
        await tick(10)
        expect(screen.toJSON()).toBeNull()
        expect(calls).toEqual([])
    })

    it('asks first, turns it on, waits, then tells the person once and offers to open it', async () => {
        answersQueue = [
            { kind: 'work', other: 'personal', state: 'none', lead: 'Butler', dept: 'Home Base' },
            { kind: 'work', other: 'personal', state: 'making', lead: 'Butler', dept: 'Home Base' },
            { kind: 'work', other: 'personal', state: 'making', lead: 'Butler', dept: 'Home Base' },
            { kind: 'work', other: 'personal', state: 'ready', workspaceId: 41, lead: 'Butler', dept: 'Home Base' },
        ]
        const onReady = jest.fn()
        await render(<OtherWorkspaceItem onReady={onReady} />)
        await tick(10)
        expect(screen.getByText('Turn On Personal')).toBeTruthy()
        expect(screen.getByText('Included in your plan')).toBeTruthy()

        await fireEvent.press(screen.getByText('Turn On Personal'))
        expect(calls.filter(call => call.method === 'POST')).toEqual([])
        expect(asked()).toMatchObject({ title: 'Turn on your Personal workspace?', cancelLabel: 'Cancel', submitLabel: 'Turn On' })
        expect(asked().message).toContain('home and personal life')
        expect(asked().message).toContain('Butler leads your crew there.')
        expect(asked().message).toContain('What should it be called? Leave it empty for My Home.')

        await act(async () => {
            asked().onSubmit('  The Lees ')
            await settle(10)
        })
        expect(calls.at(-1)).toEqual({ url: 'https://s.test/v1/workspaces/other', method: 'POST', body: { name: 'The Lees' } })
        expect(screen.getByText('Setting Up Personal…')).toBeTruthy()

        await tick(POLL_MS + 10)
        expect(screen.getByText('Setting Up Personal…')).toBeTruthy()
        await tick(POLL_MS + 10)
        expect(screen.toJSON()).toBeNull()
        expect(onReady).toHaveBeenCalled()
        const [readyTitle, readyBody, readyButtons] = alert.mock.calls.at(-1) as [string, string, { text: string; onPress?: () => void }[]]
        expect(readyTitle).toBe('Your Personal workspace is ready')
        expect(readyBody).toBe('Butler is waiting for you in Home Base.')
        readyButtons.find(button => button.text === 'Open It')!.onPress!()
        expect(mockAuth.switchWorkspace).toHaveBeenCalledWith(41)

        // Ready is the end: nothing more is asked, and the person is not told twice.
        const sent = calls.length
        const told = alert.mock.calls.length
        await tick(POLL_MS * 3)
        expect(calls).toHaveLength(sent)
        expect(alert.mock.calls).toHaveLength(told)
    })

    it('says so when the service refuses', async () => {
        answersQueue = [{ kind: 'personal', other: 'work', state: 'none', lead: 'Chief', dept: 'Crew HQ' }]
        mockLead = 'butler'
        await render(<OtherWorkspaceItem />)
        await tick(10)
        await fireEvent.press(screen.getByText('Turn On Work'))
        expect(asked().message).toContain('Chief leads your crew there.')
        expect(asked().message).toContain('Leave it empty for My Business.')
        globalThis.fetch = jest.fn(async () => new Response(JSON.stringify({ error: { code: 'notAdmin', message: 'Only the person who pays for this plan can turn on its other workspace.' } }), { status: 403 })) as unknown as typeof fetch
        await act(async () => {
            asked().onSubmit('')
            await settle(10)
        })
        expect(jest.mocked(globalThis.fetch).mock.calls.at(-1)![1]).toMatchObject({ method: 'POST', body: '{}' })
        expect(alert.mock.calls.at(-1)).toEqual(["Couldn't turn it on", 'Only the person who pays for this plan can turn on its other workspace.'])
        expect(screen.getByText('Turn On Work')).toBeTruthy()
    })
})

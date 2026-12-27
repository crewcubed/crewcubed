import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'

import { AccountPhoto, AiProvidersRow, BillingRow, providersToShow, StrongValueRow } from '@/components/settings/CrewCubedPreferences'

const connections: { provider: string }[] = []
jest.mock('@/data/useAiConnections', () => ({ useAiConnections: () => ({ view: { connections } }) }))

const mockOpen = jest.fn(async (_url: string) => {})
jest.mock('@/lib/crew-cubed-billing', () => ({ openBillingPage: (url: string) => mockOpen(url) }))
const mockBilling = jest.fn(async (_caller: unknown) => 'https://billing.stripe.com/p/session/x')
jest.mock('@/data/crew-cubed-service', () => ({ planBillingUrl: (caller: unknown) => mockBilling(caller) }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ me: { workspace: { id: 7 } }, session: { access_token: 'token' } }) }))

const user = { id: 'u1', email: 'ada@example.com', name: 'Ada Lovelace', avatarUrl: null }

describe('Crew Cubed Preferences', () => {
    it('shows the account photo, the initials when there is none', async () => {
        const { rerender } = await render(<AccountPhoto user={{ ...user, avatarUrl: 'https://example.com/ada.webp' }} size={44} />)
        expect(screen.getByTestId('account-photo')).toBeTruthy()
        await rerender(<AccountPhoto user={user} size={44} />)
        expect(screen.queryByTestId('account-photo')).toBeNull()
        expect(screen.getByText('AL')).toBeTruthy()
    })

    it('writes the label of a bold row', async () => {
        await render(<StrongValueRow label="Workspace" value="Acme" />)
        expect(screen.getByText('Workspace')).toBeTruthy()
        expect(screen.getByText('Acme')).toBeTruthy()
    })

    it('shows the connected providers once each, four at most, and the main ones when none is connected', async () => {
        expect(providersToShow(['claude', 'claude', 'custom', 'openai'])).toEqual(['claude', 'openai'])
        expect(providersToShow(['claude', 'openai', 'google', 'grok', 'openrouter'])).toHaveLength(4)
        expect(providersToShow([])).toEqual(['claude', 'openai', 'google', 'grok'])
    })

    it("opens the plan's billing page over the app, once for two quick taps", async () => {
        let answer = (_url: string) => {}
        mockBilling.mockReturnValueOnce(new Promise(resolve => (answer = resolve)))
        await render(<BillingRow />)
        await fireEvent.press(screen.getByTestId('row-billing'))
        await fireEvent.press(screen.getByTestId('row-billing'))
        answer('https://billing.stripe.com/p/session/x')
        await waitFor(() => expect(mockOpen).toHaveBeenCalledWith('https://billing.stripe.com/p/session/x'))
        expect(mockBilling).toHaveBeenCalledTimes(1)
        expect(mockBilling).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 })
    })

    it('opens the providers', async () => {
        const open = jest.fn()
        await render(<AiProvidersRow label="AI Providers" onPress={open} />)
        await fireEvent.press(screen.getByTestId('row-ai-providers'))
        expect(open).toHaveBeenCalled()
    })
})

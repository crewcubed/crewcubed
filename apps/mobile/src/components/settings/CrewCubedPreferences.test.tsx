import { fireEvent, render, screen } from '@testing-library/react-native'

import { AccountPhoto, AiProvidersRow, providersToShow, StrongValueRow } from '@/components/settings/CrewCubedPreferences'

const connections: { provider: string }[] = []
jest.mock('@/data/useAiConnections', () => ({ useAiConnections: () => ({ view: { connections } }) }))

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

    it('opens the providers', async () => {
        const open = jest.fn()
        await render(<AiProvidersRow label="AI Providers" onPress={open} />)
        await fireEvent.press(screen.getByTestId('row-ai-providers'))
        expect(open).toHaveBeenCalled()
    })
})

// [CREW-CUBED] Upgrades: the AI credits left under Crew Cubed in AI Providers.
import { render, renderHook, screen, waitFor } from '@testing-library/react-native'

import { useCrewCubedCreditsLeft } from './CrewCubedCreditsLeft'
import { CrewCubedCreditsLeft } from './CrewCubedCreditsLeftLine'

jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token' }, me: { workspace: { id: 7 } } }) }))

describe('AI credits left under Crew Cubed', () => {
    it('reads the balance from the service as the person', async () => {
        const load = jest.fn().mockResolvedValue({ credits: { left: 1500 } })
        const { result } = await renderHook(() => useCrewCubedCreditsLeft(load))
        await waitFor(() => expect(result.current).toBe(1500))
        expect(load).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 })
    })

    it('shows the count, and nothing without one', async () => {
        await render(<CrewCubedCreditsLeft left={1500} />)
        expect(screen.getByTestId('provider-credits-left')).toHaveTextContent('1,500 AI credits left')
        await render(<CrewCubedCreditsLeft left={null} />)
        expect(screen.queryByTestId('provider-credits-left')).toBeNull()
    })
})

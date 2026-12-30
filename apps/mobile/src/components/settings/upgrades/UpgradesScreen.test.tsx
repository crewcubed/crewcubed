import { NO_UPGRADES, type UpgradesView } from '@rerun/contracts'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { UpgradesScreen, type UpgradesActions } from '@/components/settings/upgrades/UpgradesScreen'

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useNavigation: () => ({ getState: () => ({ index: 1 }) }), useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]) }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token' }, me: { workspace: { id: 7 } } }) }))

const view = (over: Partial<UpgradesView> = {}): UpgradesView => ({
    forSale: true,
    offer: {
        currency: 'usd',
        proApps: [
            { app: 'whatsapp', unitCents: null },
            { app: 'linkedin', unitCents: null },
            { app: 'slack', unitCents: null },
        ],
        machines: [
            { size: 'small', vcpus: 2, memoryGib: 8, diskGib: 20, unitCents: 0 },
            { size: 'medium', vcpus: 4, memoryGib: 16, diskGib: 60, unitCents: 3000 },
            { size: 'large', vcpus: 8, memoryGib: 32, diskGib: 150, unitCents: 9000 },
        ],
    },
    paid: NO_UPGRADES,
    running: { machineSize: 'small' },
    status: 'none',
    renewsAt: null,
    canChange: true,
    endsAtPeriodEnd: false,
    scheduled: null,
    credits: { left: 250, packs: [{ priceId: 'price_credits', credits: 1000, cents: 1500 }], owed: 0 },
    ...over,
})

function actions(first: UpgradesView): UpgradesActions & { [K in keyof UpgradesActions]: jest.Mock } {
    return { load: jest.fn().mockResolvedValue(first), change: jest.fn().mockResolvedValue({ url: 'https://checkout.stripe.test/cs', view: first }), billing: jest.fn().mockResolvedValue('https://billing.stripe.test'), buyCredits: jest.fn().mockResolvedValue('https://checkout.stripe.test/credits'), open: jest.fn().mockResolvedValue(undefined), openBilling: jest.fn().mockResolvedValue(undefined) }
}

describe('Settings → Upgrades', () => {
    it('adds up the choice, then opens the hosted checkout for a first purchase', async () => {
        const fake = actions(view())
        await render(<UpgradesScreen actions={fake} />)
        await fireEvent.press(await screen.findByTestId('machine-medium'))
        expect(screen.getByLabelText('More WhatsApp Pro')).toBeDisabled()
        expect(screen.queryByLabelText('More Slack')).toBeNull()
        expect(screen.getByTestId('included-slack')).toHaveTextContent('SlackIncluded')
        expect(screen.getByTestId('included-telegram')).toHaveTextContent('TelegramIncluded')
        expect(screen.getByTestId('upgrades-total')).toHaveTextContent('$30.00 a month')
        await fireEvent.press(screen.getByText('Pay and upgrade'))
        expect(fake.change).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, { machineSize: 'medium', proApps: { whatsapp: 0, linkedin: 0, slack: 0 } })
        await screen.findByText('Pay and upgrade')
        expect(fake.open).toHaveBeenCalledWith('https://checkout.stripe.test/cs')
    })

    it('shows a member the plan read-only, with no buttons', async () => {
        await render(<UpgradesScreen actions={actions(view({ canChange: false, paid: { machineSize: 'large', proApps: { whatsapp: 0, linkedin: 0, slack: 0 } }, status: 'active', running: { machineSize: 'large' } }))} />)
        expect(await screen.findByText('Only an admin of your workspace can change upgrades.')).toBeTruthy()
        expect(screen.queryByText('Save changes')).toBeNull()
        expect(screen.queryByText('Billing')).toBeNull()
        expect(screen.getByTestId('upgrades-total')).toHaveTextContent('$90.00 a month')
    })

    it('says plainly when nothing is on sale yet', async () => {
        await render(<UpgradesScreen actions={actions(view({ forSale: false }))} />)
        expect(await screen.findByTestId('upgrades-notice')).toHaveTextContent('Upgrades are not open yet.')
        expect(screen.queryByText('Pay and upgrade')).toBeNull()
    })

    it('says when the plan goes back to Small at the end of the month', async () => {
        await render(<UpgradesScreen actions={actions(view({ status: 'active', endsAtPeriodEnd: true, renewsAt: '2027-01-15T00:00:00.000Z', paid: { machineSize: 'medium', proApps: { whatsapp: 0, linkedin: 0, slack: 0 } }, running: { machineSize: 'medium' } }))} />)
        expect(await screen.findByTestId('upgrades-notice')).toHaveTextContent(/Back to Small on/)
    })

    it('buys a pack of credits in the hosted checkout, and says what is left and owed', async () => {
        const fake = actions(view({ credits: { left: 250, packs: [{ priceId: 'price_credits', credits: 1000, cents: 1500 }], owed: 1000 } }))
        await render(<UpgradesScreen actions={fake} />)
        expect(await screen.findByTestId('credits-balance')).toHaveTextContent('AI credits left2501,000 credits are on the way.')
        await fireEvent.press(screen.getByText('Buy'))
        expect(fake.buyCredits).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, 'price_credits')
        await screen.findByText('Buy')
        expect(fake.open).toHaveBeenCalledWith('https://checkout.stripe.test/credits')
    })

    it('says when a smaller machine starts', async () => {
        await render(<UpgradesScreen actions={actions(view({ status: 'active', paid: { machineSize: 'medium', proApps: { whatsapp: 0, linkedin: 0, slack: 0 } }, running: { machineSize: 'large' }, scheduled: { machineSize: 'medium', at: '2027-01-15T12:00:00.000Z' } }))} />)
        expect(await screen.findByTestId('upgrades-notice')).toHaveTextContent(/Changes to Medium on/)
    })

    it('opens billing over the app, and reads again once it closes', async () => {
        const fake = actions(view({ status: 'active', paid: { machineSize: 'medium', proApps: { whatsapp: 0, linkedin: 0, slack: 0 } }, running: { machineSize: 'medium' } }))
        await render(<UpgradesScreen actions={fake} />)
        const billing = await screen.findByText('Billing')
        const before = fake.load.mock.calls.length
        await fireEvent.press(billing)
        await waitFor(() => expect(fake.load.mock.calls.length).toBe(before + 1))
        expect(fake.openBilling).toHaveBeenCalledWith('https://billing.stripe.test')
        expect(fake.open).not.toHaveBeenCalled()
    })

    it('shows the service message when a change is refused', async () => {
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
        const fake = actions(view({ status: 'active', paid: { machineSize: 'large', proApps: { whatsapp: 0, linkedin: 0, slack: 0 } }, running: { machineSize: 'large' } }))
        const { ServiceCallError } = jest.requireActual('@/data/crew-cubed-service')
        fake.change.mockRejectedValue(new ServiceCallError('Free some space first, then try again.', 'machineTooFull'))
        await render(<UpgradesScreen actions={fake} />)
        await fireEvent.press(await screen.findByTestId('machine-small'))
        await fireEvent.press(screen.getByText('Save changes'))
        await screen.findByText('Billing')
        await new Promise(resolve => setTimeout(resolve, 0))
        expect(alert).toHaveBeenCalledWith("Couldn't change your upgrades", 'Free some space first, then try again.')
        alert.mockRestore()
    })
})

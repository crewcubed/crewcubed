// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { HomeHeader } from '@/components/home/HomeHeader'

let mockOrigin: string | null = 'https://service.crewcubed.com'

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('@/config/crew-cubed-service', () => ({
    get SERVICE_ORIGIN() {
        return mockOrigin
    },
}))
jest.mock('@/components/ui/GlassButton', () => {
    const { Pressable } = jest.requireActual('react-native')
    return { GLASS_BUTTON_SIZE: 44, GlassButton: ({ label, onPress }: { label: string; onPress: () => void }) => <Pressable accessibilityLabel={label} onPress={onPress} /> }
})
jest.mock('@/components/home/AccountMenu', () => ({ AccountMenu: () => null }))
jest.mock('@/components/ui/NativeMenu', () => ({ NativeMenu: () => null, MenuItem: () => null, CircleTrigger: () => null }))
jest.mock('@/components/home/InboxButton', () => ({ InboxButton: () => null }))
jest.mock('@/components/templates/CrewCubedTemplateEntry', () => {
    const { Pressable } = jest.requireActual('react-native')
    return { TemplatesButton: () => <Pressable accessibilityLabel="Browse Templates" /> }
})

const header = () => <HomeHeader inboxCount={0} onInbox={() => {}} onNewCoworker={() => {}} onNewBox={() => {}} />

describe('Upgrades on Home', () => {
    beforeEach(() => {
        mockOrigin = 'https://service.crewcubed.com'
        jest.mocked(router.push).mockClear()
    })

    it('sits right after Templates and opens the Upgrades screen', async () => {
        await render(header())
        const row = screen.toJSON() as { children: { props: { accessibilityLabel?: string } }[] }
        const labels = row.children.map(child => child.props.accessibilityLabel)
        const templates = labels.indexOf('Browse Templates')
        expect(labels[templates + 1]).toBe('Upgrades')
        await fireEvent.press(screen.getByLabelText('Upgrades'))
        expect(router.push).toHaveBeenCalledWith('/settings/upgrades')
    })

    it('is not there on a server without the Crew Cubed service', async () => {
        mockOrigin = null
        await render(header())
        expect(screen.queryByLabelText('Upgrades')).toBeNull()
    })
})

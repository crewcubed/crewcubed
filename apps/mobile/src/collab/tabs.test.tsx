// [CREW-CUBED] The tab bar with and without Crew Collab: five tabs at most, or Android stops and iOS adds a More.
import { render, screen } from '@testing-library/react-native'

import HomeTabs from '@/app/(tabs)/_layout'
import { VaultRow } from '@/components/settings/CrewCubedPreferences'
import { I18nProvider } from '@/i18n/I18nProvider'

let mockShown: string[] = []
jest.mock('expo-router/native-tabs', () => {
    const { Children } = jest.requireActual('react')
    const Trigger = Object.assign(() => null, { Icon: () => null, Label: () => null })
    const NativeTabs = ({ children }: { children: React.ReactElement<{ name: string; hidden?: boolean }>[] }) => {
        mockShown = (Children.toArray(children) as typeof children).filter(child => !child.props.hidden).map(child => child.props.name)
        return null
    }
    return { NativeTabs: Object.assign(NativeTabs, { Trigger }) }
})
jest.mock('@/config/crew-cubed-collab', () => ({ COLLAB_ORIGIN: 'https://collab.example' }))
jest.mock('@/auth/secure-storage', () => ({ KEYCHAIN: {} }))
let mockPeople = '[]'
jest.mock('expo-secure-store', () => ({ getItem: () => mockPeople, setItemAsync: async () => {} }))
let mockFeatures: { brain?: boolean; vault?: boolean } = {}
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: null, me: { user: { id: 'ann' }, workspace: { id: mockId, features: mockFeatures } } }) }))
let mockId = 1

async function tabs(features: typeof mockFeatures = {}) {
    mockFeatures = features
    await render(
        <I18nProvider>
            <HomeTabs />
            <VaultRow />
        </I18nProvider>
    )
    return mockShown
}

describe('the tab bar', () => {
    beforeAll(() => void (mockPeople = '["ann 7"]'))

    it('is as it always was for whoever has no Collab', async () => {
        mockId = 1
        expect(await tabs()).toEqual(['index', 'brain-tab', 'vault-tab', 'settings-tab', 'search-tab'])
        expect(screen.queryByTestId('row-vault')).toBeNull()
    })

    it('gives the place of the Vault to Collab, and the Vault a row in Preferences', async () => {
        mockId = 7
        expect(await tabs()).toEqual(['index', 'brain-tab', 'collab-tab', 'settings-tab', 'search-tab'])
        expect(screen.getByTestId('row-vault')).toBeTruthy()
    })

    it('leaves the Vault where there is room, and hides one that is off', async () => {
        mockId = 7
        expect(await tabs({ brain: false })).toEqual(['index', 'vault-tab', 'collab-tab', 'settings-tab', 'search-tab'])
        expect(await tabs({ vault: false })).toEqual(['index', 'brain-tab', 'collab-tab', 'settings-tab', 'search-tab'])
        expect(screen.queryByTestId('row-vault')).toBeNull()
    })
})

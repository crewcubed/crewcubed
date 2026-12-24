// [CREW-CUBED] The iPad's side rail offered Rerun's referral when the hub sent one.
import { render, screen } from '@testing-library/react-native'

import { SideRail } from '@/components/home/SideRail'

jest.mock('@/config/crew-cubed-service', () => ({ ...jest.requireActual('@/config/crew-cubed-service'), SERVICE_ORIGIN: 'https://service.crewcubed.com' }))
jest.mock('@/data/useReferral', () => ({ useReferral: () => ({ value: { link: 'https://example.com/i/ada' } }) }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('@/components/ui/NativeMenu', () => ({ NativeMenu: () => null, MenuItem: () => null, MenuToggle: () => null }))
jest.mock('@/components/home/WorkspaceMenu', () => ({ useWorkspaces: () => [] }))
jest.mock('@/components/home/workspace-logos', () => ({ ...jest.requireActual('@/components/home/workspace-logos'), useWorkspaceLogoFiles: () => new Map() }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ me: { user: { name: 'Ada' }, workspace: { id: 1, name: 'Acme' } } }) }))

it('never offers a referral in a store build', async () => {
    await render(<SideRail />)
    expect(screen.getByText('Settings')).toBeTruthy()
    expect(screen.queryByText(/invite/i)).toBeNull()
})

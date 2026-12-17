// [CREW-CUBED] The phone template library rendered with sample templates: its Home entry, the library,
// one template, and who gets it. A bare string next to a component would crash a phone ("Text strings
// must be rendered within a <Text>"), so every render is checked for one.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import TemplateLibrary from '@/app/templates/index'
import TemplateDetail from '@/app/templates/[slug]'
import { HomeHeader } from '@/components/home/HomeHeader'

let mockWorkspace: { id: number; role?: 'admin' | 'member'; chiefOfStaff?: boolean; features?: { rerunTemplates: boolean } } = { id: 7 }
// The Crew Cubed service's catalog: off (no service) unless a test sets it.
let mockCatalog: { state: string; items?: { id: string; name: string; description: string; members: { name: string; role: string }[]; art: null }[]; library?: Record<string, string> } = { state: 'off' }

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-router', () => {
    const { Text } = jest.requireActual('react-native')
    return { router: { push: jest.fn(), back: jest.fn(), dismissAll: jest.fn() }, useLocalSearchParams: () => ({ slug: 'invoice-chaser' }), Redirect: ({ href }: { href: string }) => <Text>{`redirect:${href}`}</Text> }
})
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token' }, me: { user: { id: 'u1' }, workspace: mockWorkspace } }) }))
// The glass button draws natively on iOS: a labelled button stands in for it.
jest.mock('@/components/ui/GlassButton', () => {
    const { Pressable } = jest.requireActual('react-native')
    return { GLASS_BUTTON_SIZE: 44, GlassButton: ({ label, onPress }: { label: string; onPress: () => void }) => <Pressable accessibilityLabel={label} onPress={onPress} /> }
})
// The system picker draws natively: a row of plain buttons stands in for it.
jest.mock('@/components/ui/SegmentedControl', () => {
    const { Pressable, Text, View } = jest.requireActual('react-native')
    return {
        SegmentedControl: ({ options, onChange }: { options: { value: string; label: string }[]; onChange: (value: string) => void }) => (
            <View>
                {options.map(option => (
                    <Pressable key={option.value} onPress={() => onChange(option.value)}>
                        <Text>{option.label}</Text>
                    </Pressable>
                ))}
            </View>
        ),
    }
})
jest.mock('@/components/home/AccountMenu', () => ({ AccountMenu: () => null }))
jest.mock('@/components/ui/NativeMenu', () => ({ NativeMenu: () => null, MenuItem: () => null, CircleTrigger: () => null }))
jest.mock('@/lib/in-app-browser', () => ({ openInAppBrowser: jest.fn() }))
jest.mock('@/components/templates/useCrewCubedTemplates', () => ({
    // The scope a client of an organization gets with Rerun's templates switched off: none of them.
    useCrewCubedTemplates: () => ({ state: 'ready', templates: mockWorkspace.features?.rerunTemplates === false ? [] : jest.requireActual('@/data/crew-cubed-templates').toPhoneTemplates(jest.requireActual('./crew-cubed-template-fixture').TEMPLATE_ROWS), reload: () => {} }),
}))
jest.mock('@/data/crew-cubed-service', () => ({ ...jest.requireActual('@/data/crew-cubed-service'), useCoreCrewCatalog: () => ({ ...mockCatalog, reload: () => {} }), installCoreTemplate: jest.fn(async () => ({ templateId: 'copy-1', deptId: 'b1', memberIds: ['c1'], warnings: [] })) }))
jest.mock('@/components/templates/template-install-draft', () => ({ draftInChiefGeneral: jest.fn(async () => {}), chiefGeneralHref: { pathname: '/chat/[id]', params: { id: 'general' } } }))

type RenderedNode = { type: string; children: (RenderedNode | string)[] | null }

function looseText(node: RenderedNode | RenderedNode[] | string | null, parent = 'root'): string[] {
    if (node === null) return []
    if (typeof node === 'string') return parent === 'Text' ? [] : [`"${node}" in <${parent}>`]
    if (Array.isArray(node)) return node.flatMap(child => looseText(child, parent))
    return (node.children ?? []).flatMap((child: RenderedNode | string) => looseText(child, node.type))
}

beforeEach(() => {
    mockWorkspace = { id: 7 }
    mockCatalog = { state: 'off' }
    jest.mocked(router.push).mockClear()
})

describe('the Home header', () => {
    it('opens the library from its Templates button, with no bare text beside it', async () => {
        await render(<HomeHeader inboxCount={0} onInbox={() => {}} onNewCoworker={() => {}} onNewBox={() => {}} />)
        expect(looseText(screen.toJSON() as RenderedNode | RenderedNode[] | null)).toEqual([])
        await fireEvent.press(screen.getByLabelText('Browse Templates'))
        expect(router.push).toHaveBeenCalledWith('/templates')
    })

    it('has no Templates button where the scope holds no template', async () => {
        mockWorkspace = { id: 7, features: { rerunTemplates: false } }
        await render(<HomeHeader inboxCount={0} onInbox={() => {}} onNewCoworker={() => {}} onNewBox={() => {}} />)
        expect(screen.queryByLabelText('Browse Templates')).toBeNull()
    })

    it("keeps the Templates button in an organization's workspace without a Chief of Staff", async () => {
        mockWorkspace = { id: 7, chiefOfStaff: false }
        await render(<HomeHeader inboxCount={0} onInbox={() => {}} onNewCoworker={() => {}} onNewBox={() => {}} />)
        expect(screen.getByLabelText('Browse Templates')).toBeTruthy()
    })
})

describe('the library', () => {
    it('lists the templates, their Crew Members and their use cases', async () => {
        await render(<TemplateLibrary />)
        expect(looseText(screen.toJSON() as RenderedNode | RenderedNode[] | null)).toEqual([])
        expect(screen.getByText('Lead Desk')).toBeTruthy()
        await fireEvent.press(screen.getByText('Crew Members'))
        expect(screen.getByText('Scout')).toBeTruthy()
        expect(looseText(screen.toJSON() as RenderedNode | RenderedNode[] | null)).toEqual([])
        await fireEvent.press(screen.getByText('Use Cases'))
        expect(screen.getByText('Chase invoices')).toBeTruthy()
        expect(looseText(screen.toJSON() as RenderedNode | RenderedNode[] | null)).toEqual([])
    })

    it('puts Core Crew first, even while it loads', async () => {
        mockCatalog = { state: 'loading' }
        await render(<TemplateLibrary />)
        expect(screen.getAllByText(/^(Core Crew|Templates|Crew Members|Use Cases)$/).map(node => node.props.children)).toEqual(['Core Crew', 'Templates', 'Crew Members', 'Use Cases'])
    })

    it('opens a template the service offers on its own page, where the phone adds it', async () => {
        mockCatalog = { state: 'ready', items: [{ id: 't2', name: 'Lead Desk', description: 'd', members: [], art: null }], library: {} }
        await render(<TemplateLibrary />)
        await fireEvent.press(screen.getByText('Templates'))
        await fireEvent.press(screen.getByText('Lead Desk'))
        expect(router.push).toHaveBeenCalledWith({ pathname: '/templates/core/[id]', params: { id: 't2' } })
    })

    it('sends a workspace without the library home', async () => {
        mockWorkspace = { id: 7, features: { rerunTemplates: false } }
        await render(<TemplateLibrary />)
        expect(screen.getByText('redirect:/')).toBeTruthy()
    })
})

describe('one template', () => {
    it('types the install request into the Chief of Staff and opens its General', async () => {
        const { draftInChiefGeneral } = jest.requireMock('@/components/templates/template-install-draft')
        await render(<TemplateDetail />)
        expect(looseText(screen.toJSON() as RenderedNode | RenderedNode[] | null)).toEqual([])
        await fireEvent.press(screen.getByText('Use Template'))
        expect(draftInChiefGeneral).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, 'Please install the "Invoice Chaser" template for me (invoice-chaser).')
        expect(router.push).toHaveBeenCalledWith({ pathname: '/chat/[id]', params: { id: 'general' } })
    })

    it('adds a template the service offers from the phone, with no Chief of Staff and no desktop', async () => {
        mockWorkspace = { id: 7, chiefOfStaff: false }
        mockCatalog = { state: 'ready', items: [{ id: 't1', name: 'Invoice Chaser', description: 'd', members: [], art: null }], library: {} }
        await render(<TemplateDetail />)
        expect(screen.queryByText('Templates are installed from the Crew Cubed desktop app.')).toBeNull()
        await fireEvent.press(screen.getByText('Add to My Crew'))
        expect(router.push).toHaveBeenCalledWith({ pathname: '/templates/core/[id]', params: { id: 't1' } })
    })

    it('adds our copy of a Rerun template from its own page, with the copy\'s id', async () => {
        const { installCoreTemplate } = jest.requireMock('@/data/crew-cubed-service')
        mockWorkspace = { id: 7, role: 'admin', chiefOfStaff: false }
        mockCatalog = { state: 'ready', items: [], library: { 'invoice-chaser': 'copy-1' } }
        await render(<TemplateDetail />)
        expect(looseText(screen.toJSON() as RenderedNode | RenderedNode[] | null)).toEqual([])
        expect(screen.queryByText('Templates are installed from the Crew Cubed desktop app.')).toBeNull()
        expect(screen.queryByText('Use Template')).toBeNull()
        await fireEvent.press(screen.getByText('Add to My Crew'))
        expect(installCoreTemplate).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, 'copy-1', undefined)
        expect(screen.getByText('Add to a Dept.')).toBeTruthy()
    })

    it('shows no install button while the catalog loads, so Use Template never flashes before our copy', async () => {
        mockWorkspace = { id: 7, role: 'admin', chiefOfStaff: true }
        mockCatalog = { state: 'loading' }
        await render(<TemplateDetail />)
        expect(screen.queryByText('Use Template')).toBeNull()
        expect(screen.queryByText('Add to My Crew')).toBeNull()
    })

    it('asks a member who is not an admin to have an admin add our copy', async () => {
        mockWorkspace = { id: 7, role: 'member', chiefOfStaff: true }
        mockCatalog = { state: 'ready', items: [], library: { 'invoice-chaser': 'copy-1' } }
        await render(<TemplateDetail />)
        expect(screen.queryByText('Add to My Crew')).toBeNull()
        expect(screen.queryByText('Use Template')).toBeNull()
        expect(screen.getByText('Ask an admin of your workspace to add it.')).toBeTruthy()
    })

    it('sends a workspace without a Chief of Staff to the desktop app, never to the web app', async () => {
        const { draftInChiefGeneral } = jest.requireMock('@/components/templates/template-install-draft')
        const { openInAppBrowser } = jest.requireMock('@/lib/in-app-browser')
        jest.mocked(draftInChiefGeneral).mockClear()
        mockWorkspace = { id: 7, chiefOfStaff: false }
        await render(<TemplateDetail />)
        expect(screen.getByText('Templates are installed from the Crew Cubed desktop app.')).toBeTruthy()
        expect(screen.queryByText('Use Template')).toBeNull()
        expect(draftInChiefGeneral).not.toHaveBeenCalled()
        expect(openInAppBrowser).not.toHaveBeenCalled()
    })
})


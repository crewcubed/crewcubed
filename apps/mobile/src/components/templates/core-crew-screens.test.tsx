// [CREW-CUBED] The Core Crew on the phone, rendered with a sample catalog from the Crew Cubed service: the
// library's Core Crew tab, one template, and Add to a Dept. for an admin. Every render is checked for a
// bare string, which would crash a phone.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import TemplateLibrary from '@/app/templates/index'
import CoreCrewDetail from '@/app/templates/core/[id]'
import { installCoreTemplate } from '@/data/crew-cubed-service'

let mockRole: 'admin' | 'member' = 'admin'
const mockSales = [{ id: 'sales', name: 'Sales Crew', description: 'Finds leads and follows them up.', members: [{ name: 'Ann Lee', role: 'Rep' }, { name: 'Bo Diaz', role: 'Closer' }], art: null }]
let mockItems: object[] = mockSales

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-router', () => {
    const { Text } = jest.requireActual('react-native')
    return { router: { push: jest.fn(), back: jest.fn(), dismissAll: jest.fn() }, useLocalSearchParams: () => ({ id: 'sales' }), Redirect: ({ href }: { href: string }) => <Text>{`redirect:${href}`}</Text> }
})
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token', user: { id: 'u1' } }, me: { user: { id: 'u1' }, workspace: { id: 7, role: mockRole } } }) }))
jest.mock('@/components/ui/GlassButton', () => {
    const { Pressable } = jest.requireActual('react-native')
    return { GLASS_BUTTON_SIZE: 44, GlassButton: ({ label, onPress }: { label: string; onPress: () => void }) => <Pressable accessibilityLabel={label} onPress={onPress} /> }
})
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
jest.mock('@/components/templates/useCrewCubedTemplates', () => ({ useCrewCubedTemplates: () => ({ state: 'ready', templates: [], reload: () => {}, refreshing: false }) }))
jest.mock('@/data/useForemanName', () => ({ useChiefOfStaff: () => false }))
jest.mock('@/data/crew-cubed-service', () => ({
    useCoreCrewCatalog: () => ({ state: 'ready', items: mockItems, library: {}, reload: () => {} }),
    listDepts: jest.fn(async () => [{ id: 'b1', name: 'Sales' }]),
    createDept: jest.fn(),
    installCoreTemplate: jest.fn(async () => ({ templateId: 'sales', deptId: 'b1', memberIds: ['c1', 'c2'], warnings: [] })),
}))

type RenderedNode = { type: string; children: (RenderedNode | string)[] | null }

function looseText(node: RenderedNode | RenderedNode[] | string | null, parent = 'root'): string[] {
    if (node === null) return []
    if (typeof node === 'string') return parent === 'Text' ? [] : [`"${node}" in <${parent}>`]
    if (Array.isArray(node)) return node.flatMap(child => looseText(child, parent))
    return (node.children ?? []).flatMap((child: RenderedNode | string) => looseText(child, node.type))
}

beforeEach(() => {
    mockRole = 'admin'
    jest.clearAllMocks()
})

describe('the Core Crew on the phone', () => {
    it('opens the library on the Core Crew tab, and a card opens its template', async () => {
        await render(<TemplateLibrary />)
        expect(looseText(screen.toJSON() as RenderedNode | RenderedNode[] | null)).toEqual([])
        expect(screen.getByText('Core Crew')).toBeTruthy()
        await fireEvent.press(screen.getByText('Sales Crew'))
        expect(router.push).toHaveBeenCalledWith({ pathname: '/templates/core/[id]', params: { id: 'sales' } })
    })

    it('lets an admin add it to a Dept.', async () => {
        await render(<CoreCrewDetail />)
        expect(looseText(screen.toJSON() as RenderedNode | RenderedNode[] | null)).toEqual([])
        expect(screen.getAllByText('Ann Lee').length).toBeGreaterThan(0)
        await fireEvent.press(screen.getByText('Add to a Dept.'))
        await fireEvent.press(await screen.findByText('Sales'))
        await waitFor(() => expect(installCoreTemplate).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, 'sales', 'b1'))
        await waitFor(() => expect(router.dismissAll).toHaveBeenCalled())
    })

    it('lets an admin just add it, to the first Dept.', async () => {
        jest.mocked(installCoreTemplate).mockClear()
        await render(<CoreCrewDetail />)
        await fireEvent.press(screen.getByText('Add to My Crew'))
        await waitFor(() => expect(installCoreTemplate).toHaveBeenCalledWith({ accessToken: 'token', workspaceId: 7 }, 'sales', undefined))
        await waitFor(() => expect(router.dismissAll).toHaveBeenCalled())
    })

    it('puts the Personal templates of one Crew Member under Specialists and Use Cases, and the Home Crew first', async () => {
        const holly = { name: 'Holly', role: 'Calendar & Reminders', skills: [{ name: 'Plan the week', description: 'Lays out your week and finds the clashes.' }] }
        mockItems = [
            { id: 'home', name: 'Home Crew', description: 'Five to start with.', members: [holly], art: null },
            { id: 'one', name: 'Home Crew · Calendar & Reminders', description: 'Holly alone.', members: [holly], art: null },
        ]
        await render(<TemplateLibrary />)
        expect(screen.queryByText('Calendar & Reminders')).toBeNull()
        await fireEvent.press(screen.getByText('Specialists'))
        await fireEvent.press(await screen.findByText('Holly'))
        expect(router.push).toHaveBeenLastCalledWith({ pathname: '/templates/core/[id]', params: { id: 'one' } })
        await fireEvent.press(screen.getByText('Use Cases'))
        expect(await screen.findByText('Plan the week')).toBeTruthy()
        expect(screen.getByText('Lays out your week and finds the clashes.')).toBeTruthy()
        mockItems = mockSales
    })

    it('tells a member to ask an admin', async () => {
        mockRole = 'member'
        await render(<CoreCrewDetail />)
        expect(screen.queryByText('Add to a Dept.')).toBeNull()
        expect(screen.queryByText('Add to My Crew')).toBeNull()
        expect(screen.getByText('Ask an admin of your workspace to add it.')).toBeTruthy()
    })
})

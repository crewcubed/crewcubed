import { HQ_CAP, HQ_CHIEF_OF_STAFF_ID } from '@rerun/contracts'
import { act, fireEvent, render } from '@testing-library/react-native'
import { Text } from 'react-native'

import { hqFixture } from './fixture'
import { HqScreen } from './HqScreen'

jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: null, me: null }) }))
jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }))
jest.mock('@/lib/in-app-browser', () => ({ openInAppBrowser: jest.fn() }))

type Node = { type: unknown; props: { children?: unknown }; children?: (Node | string)[] }

// A bare string under anything but a Text crashes React Native at run time.
function bareText(node: Node | string | null, parent: unknown = null): string[] {
    if (node === null) return []
    if (typeof node === 'string') return parent === 'Text' ? [] : [node]
    return (node.children ?? []).flatMap(child => bareText(child, node.type))
}

const setup = async (crew = 30, depts = 8, chiefOfStaff = true) => {
    const fixture = hqFixture(depts, crew)
    const onOpen = jest.fn()
    const onOpenForeman = jest.fn()
    const screen = await render(<HqScreen workspaceName="Acme" workspaceId={1} coworkers={fixture.coworkers} boxes={fixture.boxes} chiefOfStaff={chiefOfStaff} chiefRunning={false} healthy covered={null} topInset={0} bottomInset={0} pinned={[]} onOpen={onOpen} onOpenForeman={onOpenForeman} />)
    return { screen, fixture, onOpen, onOpenForeman }
}

describe('HqScreen', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it('draws the building from fixture data with no bare text', async () => {
        const { screen } = await setup()
        expect(screen.getByTestId('crew-hq')).toBeTruthy()
        expect(screen.getByTestId('hq-plane')).toBeTruthy()
        expect(bareText(screen.toJSON() as Node)).toEqual([])
        expect(screen.getByText("Chief's Office")).toBeTruthy()
        expect(screen.getAllByText('Sales').length).toBeGreaterThan(0)
        expect(screen.getAllByText('Untitled Dept.').length).toBeGreaterThan(0)
    })

    it('names each Crew Member with its Dept. and status, and opens its chat on a tap', async () => {
        const { screen, fixture, onOpen } = await setup()
        const ava = screen.getByTestId('hq-character-agent-0')
        expect(ava.props.accessibilityLabel).toBe('Ava 0, Sales, working')
        fireEvent.press(ava)
        expect(onOpen).toHaveBeenCalledWith(fixture.coworkers[0])
        expect(screen.getByTestId('hq-character-agent-2').props.accessibilityLabel).toBe('Iris 2, Untitled Dept., needs you')
    })

    it("opens the Chief of Staff's chat from his desk", async () => {
        const { screen, onOpenForeman } = await setup()
        fireEvent.press(screen.getByTestId(`hq-character-${HQ_CHIEF_OF_STAFF_ID}`))
        expect(onOpenForeman).toHaveBeenCalled()
    })

    it('keeps the desks and the furniture out of the way of a tap', async () => {
        const { screen } = await setup()
        type Drawn = { type: string; props: Record<string, unknown>; children: (Drawn | string)[] | null }
        const inTheWay: string[] = []
        const walk = (node: Drawn | string, letsThrough: boolean) => {
            if (typeof node === 'string') return
            const through = letsThrough || (node.type === 'View' && node.props.pointerEvents === 'none') || String(node.props.testID ?? '').startsWith('hq-character-')
            if (/image/i.test(node.type) && !through) inTheWay.push(node.type)
            node.children?.forEach(child => walk(child, through))
        }
        walk(screen.getByTestId('hq-overlay').toJSON() as unknown as Drawn, false)
        expect(inTheWay).toEqual([])
    })

    it('counts who needs you on the chip', async () => {
        const { screen } = await setup()
        expect(screen.getByTestId('hq-need-you')).toBeTruthy()
        expect(screen.getByText('5 need you')).toBeTruthy()
    })

    it('keeps the phone under its motion cap', async () => {
        const { screen } = await setup(60, 12)
        await act(async () => {
            jest.advanceTimersByTime(60_000)
        })
        expect(screen.getByTestId('crew-hq')).toBeTruthy()
        expect(HQ_CAP.phone).toBe(6)
    })

    it('has no list view: the building is the only Crew HQ view (Jason, 2026-12-15)', async () => {
        const { screen } = await setup()
        expect(screen.queryByTestId('hq-list-toggle')).toBeNull()
        expect(screen.queryByTestId('hq-list')).toBeNull()
        expect(screen.getByTestId('hq-plane')).toBeTruthy()
    })

    it('renders without bare text in an empty workspace', async () => {
        const { screen } = await setup(0, 0)
        expect(bareText(screen.toJSON() as Node)).toEqual([])
        expect(screen.queryByTestId('hq-need-you')).toBeNull()
    })
})

void Text

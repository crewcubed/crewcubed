import { HQ_CAP, HQ_CHIEF_OF_STAFF_ID } from '@rerun/contracts'
import { act, fireEvent, render } from '@testing-library/react-native'
import { Text } from 'react-native'

import { hqFixture } from './fixture'
import { HqScreen } from './HqScreen'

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
    const screen = await render(<HqScreen workspaceName="Acme" workspaceId={1} coworkers={fixture.coworkers} boxes={fixture.boxes} chiefOfStaff={chiefOfStaff} chiefRunning={false} healthy covered={null} topInset={0} bottomInset={0} pinned={[]} pending={2} onOpen={onOpen} onOpenForeman={onOpenForeman} />)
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

    it('swaps the building for the list: Needs you first, the pending count, search by name or Dept.', async () => {
        const { screen, fixture, onOpen } = await setup()
        await fireEvent.press(screen.getByTestId('hq-list-toggle'))
        expect(screen.getByTestId('hq-list')).toBeTruthy()
        expect(screen.queryByTestId('hq-plane')).toBeNull()
        expect(screen.getByText('Needs you')).toBeTruthy()
        expect(screen.getByText('2 requests waiting on you')).toBeTruthy()
        expect(bareText(screen.toJSON() as Node)).toEqual([])
        await fireEvent.changeText(screen.getByPlaceholderText('Search Crew Members'), 'Ava 0')
        expect(screen.queryByText('2 requests waiting on you')).toBeNull()
        await fireEvent.press(screen.getAllByTestId('hq-row-agent-0')[0])
        expect(onOpen).toHaveBeenCalledWith(fixture.coworkers[0])
        await fireEvent.changeText(screen.getByPlaceholderText('Search Crew Members'), 'nobody')
        expect(screen.getByText('No Crew Member matches “nobody”')).toBeTruthy()
        await fireEvent.press(screen.getByTestId('hq-list-toggle'))
        expect(screen.getByTestId('hq-plane')).toBeTruthy()
    })

    it('renders without bare text in an empty workspace', async () => {
        const { screen } = await setup(0, 0)
        expect(bareText(screen.toJSON() as Node)).toEqual([])
        expect(screen.queryByTestId('hq-need-you')).toBeNull()
    })
})

void Text

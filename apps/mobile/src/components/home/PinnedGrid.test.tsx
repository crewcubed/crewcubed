import { render, screen, within } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import type { HomeCoworker } from '@/components/home/board'
import { PinnedGrid } from '@/components/home/PinnedGrid'

jest.mock('@/components/ui/NativeMenu', () => {
    const { Pressable, Text, View } = jest.requireActual('react-native')
    const Item = ({ label, onPress }: { label: string; onPress: () => void }) => (
        <Pressable onPress={onPress}>
            <Text>{label}</Text>
        </Pressable>
    )
    const LongPressMenu = ({ label, items, children }: { label: string; items: ReactNode; children: ReactNode }) => (
        <View accessibilityLabel={label}>
            {children}
            {items}
        </View>
    )
    return { LongPressMenu, MenuItem: Item }
})
jest.mock('@/components/buddy/AgentBuddy', () => ({ ...jest.requireActual('@/components/buddy/AgentBuddy'), AgentBuddy: () => null }))
jest.mock('@/components/ui/CoworkerAvatar', () => ({ ...jest.requireActual('@/components/ui/CoworkerAvatar'), CoworkerAvatar: () => null }))

const coworker = (id: string, name: string): HomeCoworker => ({ id, name, handle: null, description: null, status: 'idle', paused: false, spaceId: 'hq', latest: null, pending: 0, generalSessionId: null })

// [CREW-CUBED] Chief: Chief is put back first on every render, so its long-press menu has no Unpin.
describe('PinnedGrid', () => {
    it('offers Unpin on every pinned coworker but Chief', async () => {
        await render(<PinnedGrid coworkers={[coworker('chief-1', 'Chief'), coworker('ava-1', 'Ava')]} onOpen={() => {}} onUnpin={() => {}} onDetails={() => {}} chiefId="chief-1" />)
        expect(within(screen.getByLabelText('Chief')).queryByText('Unpin')).toBeNull()
        expect(within(screen.getByLabelText('Ava')).getByText('Unpin')).toBeTruthy()
        expect(screen.getAllByText('Coworker details')).toHaveLength(2)
    })

    it('offers Unpin on everyone while Chief is not known yet', async () => {
        await render(<PinnedGrid coworkers={[coworker('chief-1', 'Chief'), coworker('ava-1', 'Ava')]} onOpen={() => {}} onUnpin={() => {}} onDetails={() => {}} />)
        expect(screen.getAllByText('Unpin')).toHaveLength(2)
    })

    it('stars a renamed Chief, and only him', async () => {
        await render(<PinnedGrid coworkers={[coworker('chief-1', 'Max'), coworker('ava-1', 'Ava')]} onOpen={() => {}} onUnpin={() => {}} onDetails={() => {}} chiefId="chief-1" />)
        expect(screen.getAllByTestId('chief-star', { includeHiddenElements: true })).toHaveLength(1)
        expect(within(screen.getByLabelText('Max (Chief)')).getByTestId('chief-star', { includeHiddenElements: true })).toBeTruthy()
        expect(within(screen.getByLabelText('Max (Chief)')).queryByText('Unpin')).toBeNull()
    })
})

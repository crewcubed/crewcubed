import { fireEvent, render, screen } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import { whatsNewEntry } from '@/components/changelog/test-entries'
import { WhatsNewCarousel } from '@/components/changelog/WhatsNewCarousel'

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)

// The native glass button does not press under Jest: a plain one stands in, with its label.
jest.mock('@/components/ui/GlassButton', () => {
    const { Pressable } = jest.requireActual<typeof import('react-native')>('react-native')
    return { GLASS_BUTTON_SIZE: 44, GlassButton: ({ label, onPress }: { label: string; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} /> }
})

const entries = [whatsNewEntry('rail'), whatsNewEntry('vault')]

const scrolledTo = (x: number, width: number, count = entries.length) => ({ nativeEvent: { contentOffset: { x, y: 0 }, contentSize: { width: width * count, height: 0 }, layoutMeasurement: { width, height: 0 } } })

describe('WhatsNewCarousel', () => {
    it('opens on the first announcement, with Skip and no arrow', async () => {
        const onDone = jest.fn()
        await render(<WhatsNewCarousel entries={entries} onDone={onDone} />)
        expect(screen.getByText('Title rail')).toBeTruthy()
        expect(screen.queryByLabelText('Done')).toBeNull()
        await fireEvent.press(screen.getByText('Skip'))
        expect(onDone).toHaveBeenCalledTimes(1)
    })

    it('trades Skip for the arrow once swiped to the last announcement', async () => {
        const onDone = jest.fn()
        await render(<WhatsNewCarousel entries={entries} onDone={onDone} />)
        const width = Dimensions.get('window').width
        await fireEvent(screen.getByTestId('whats-new-pages'), 'momentumScrollEnd', scrolledTo(width, width))
        expect(screen.queryByText('Skip')).toBeNull()
        await fireEvent.press(screen.getByLabelText('Done'))
        expect(onDone).toHaveBeenCalledTimes(1)
    })

    it('pages by the width of the sheet, narrower than the window on an iPad', async () => {
        await render(<WhatsNewCarousel entries={entries} onDone={jest.fn()} />)
        const pages = screen.getByTestId('whats-new-pages')
        await fireEvent(pages, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 600 } } })
        await fireEvent(pages, 'momentumScrollEnd', scrolledTo(300, 300))
        expect(screen.queryByText('Skip')).toBeNull()
        expect(screen.getByLabelText('Done')).toBeTruthy()
    })

    it('shows a single announcement with the arrow alone', async () => {
        await render(<WhatsNewCarousel entries={[entries[0]]} onDone={jest.fn()} />)
        expect(screen.getByLabelText('Done')).toBeTruthy()
        expect(screen.queryByText('Skip')).toBeNull()
    })

    // [CREW-CUBED] docs/crew-cubed/whats-new.md
    it('says our words over our own cubes, never the picture of the hub', async () => {
        const entry = whatsNewEntry('telegram', { title: 'Talk to your coworkers on Telegram', body: 'Give a whole Box of Rerun a bot.', portraitUrl: 'https://hub.test/theirs.png' })
        await render(<WhatsNewCarousel entries={[entry]} onDone={jest.fn()} />)
        expect(screen.getByText('Talk to your Crew Members on Telegram')).toBeTruthy()
        expect(screen.getByText('Give a whole Dept. of Crew Cubed a bot.')).toBeTruthy()
        expect(JSON.stringify(screen.toJSON())).not.toContain('theirs.png')
        await fireEvent(screen.getByTestId('news-scene', { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { width: 280, height: 336 } } })
        expect(JSON.stringify(screen.toJSON())).toContain('faye')
    })
})

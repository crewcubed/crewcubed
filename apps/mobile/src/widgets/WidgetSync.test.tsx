import { act, render } from '@testing-library/react-native'
import type { Ref } from 'react'
import { PixelRatio, Platform } from 'react-native'

import type { HomeCoworker } from '@/components/home/board'

import { faceFileName } from './crew-props'
import CrewWidget from './CrewWidget'
import { endCrewActivity, syncCrewActivity } from './live-activity'
import { WidgetSync } from './WidgetSync'

// The largest face seen drawn in the Live Activity of an iPhone (3x); 264 px and more showed as a grey block
// (RER-221). Measured, not a documented limit of WidgetKit: raise it once a larger face is seen drawn.
const MAX_FACE_PIXELS = 192
const SCREEN_SCALE = 3

const mockDrawnAt: number[] = []
const mockToDataURL = jest.fn((done: (base64: string) => void, _options: { width: number; height: number }) => done('iVBOR'))
// [CREW-CUBED] The face is drawn by CubeFace (the coworker's picture or cube agent), loaded at once here.
jest.mock('./CubeFace', () => ({
    PICTURE_WAIT_MS: 4000,
    CubeFace: ({ size, svgRef, onReady }: { size: number; svgRef: Ref<unknown>; onReady: () => void }) => {
        const react = jest.requireActual('react')
        mockDrawnAt.push(size)
        react.useImperativeHandle(svgRef, () => ({ toDataURL: mockToDataURL }))
        react.useEffect(() => onReady(), [onReady])
        return null
    },
}))
jest.mock('expo-widgets', () => ({ widgetsDirectory: 'file:///group/widgets/' }))
let mockAnsweredIcons: ReadonlyMap<string, string | null> = new Map()
jest.mock('@/data/sticker-icons', () => ({ useAnsweredStickerIcons: () => mockAnsweredIcons }))
jest.mock('@/data/useBrand', () => ({ useBrandName: () => 'Rerun', useUnderBrand: () => false }))
jest.mock('./CrewWidget', () => ({ __esModule: true, default: { updateSnapshot: jest.fn() } }))
jest.mock('@/notifications/push', () => ({ pushSyncSnapshot: () => ({ on: null }), subscribePushSync: () => () => {} }))
jest.mock('./live-activity', () => ({ syncCrewActivity: jest.fn(async () => {}), endCrewActivity: jest.fn(async () => {}) }))
const mockDeleted: string[] = []
const mockOnDisk: string[] = []
jest.mock('expo-file-system', () => {
    class File {
        uri: string
        name: string
        constructor(directory: string, name: string) {
            this.uri = `${directory}/${name}`
            this.name = name
        }
        get exists() {
            return mockOnDisk.includes(this.name)
        }
        write = jest.fn(async () => {
            mockOnDisk.push(this.name)
        })
        copy = jest.fn(async () => {})
        delete() {
            mockDeleted.push(this.name)
        }
    }
    class Directory {
        path: string
        constructor(path: string) {
            this.path = path
        }
        list() {
            return mockOnDisk.map(name => new File(this.path, name))
        }
    }
    return { File, Directory }
})

const closer: HomeCoworker = { id: 'closer', name: 'Closer', handle: null, description: null, status: 'waiting_human', paused: false, spaceId: 'box', latest: { id: 'conv-closer', title: 'Approve 12 emails', updatedAt: '2026-11-19T11:59:00Z' } as HomeCoworker['latest'], pending: 0, generalSessionId: null }

describe('WidgetSync', () => {
    beforeEach(() => {
        jest.useFakeTimers()
        mockOnDisk.length = 0
        mockDeleted.length = 0
        mockAnsweredIcons = new Map()
    })
    afterEach(() => jest.useRealTimers())

    it('saves each face whole, small enough for WidgetKit to show', async () => {
        await render(<WidgetSync coworkers={[closer]} />)
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        const drawnAt = mockDrawnAt.at(-1)!
        const savedAt = Platform.OS === 'android' ? PixelRatio.getPixelSizeForLayoutSize(drawnAt) : drawnAt
        expect(mockToDataURL).toHaveBeenCalledWith(expect.any(Function), { width: savedAt, height: savedAt })
        expect(drawnAt * SCREEN_SCALE).toBeLessThanOrEqual(MAX_FACE_PIXELS)
    })

    it('sends the crew once its faces are drawn, then draws ahead the resting face the Live Activity closes on', async () => {
        mockToDataURL.mockClear()
        jest.mocked(CrewWidget.updateSnapshot).mockClear()
        await render(<WidgetSync coworkers={[closer]} />)
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        expect(mockToDataURL).toHaveBeenCalledTimes(1)
        expect(CrewWidget.updateSnapshot).toHaveBeenCalledTimes(1)
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        expect(mockToDataURL).toHaveBeenCalledTimes(2)
        expect(mockOnDisk).toEqual([faceFileName('closer', 'waiting'), faceFileName('closer', 'done')])
        expect(CrewWidget.updateSnapshot).toHaveBeenCalledTimes(1)
    })

    it('[CREW-CUBED] draws again, as a cube, a face saved as a buddy, and deletes the buddy', async () => {
        mockOnDisk.push('buddy-closer-waiting-0-64.png')
        mockToDataURL.mockClear()
        await render(<WidgetSync coworkers={[closer]} />)
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        expect(mockToDataURL).toHaveBeenCalled()
        expect(mockOnDisk).toContain(faceFileName('closer', 'waiting'))
        expect(mockDeleted).toContain('buddy-closer-waiting-0-64.png')
    })

    it('[CREW-CUBED] shows the crew of the workspace switched to at once, and takes down the banner of the one left', async () => {
        const cook: HomeCoworker = { ...closer, id: 'cook', name: 'Cook' }
        const names = () => jest.mocked(CrewWidget.updateSnapshot).mock.calls.at(-1)?.[0].members.map(member => member.name)
        const first = await render(<WidgetSync coworkers={[closer]} workspaceId={1} />)
        await act(async () => void (await jest.advanceTimersByTimeAsync(1000)))
        expect(names()).toEqual(['Closer'])
        expect(endCrewActivity).not.toHaveBeenCalled()
        await first.unmount()
        jest.mocked(syncCrewActivity).mockClear()
        await render(<WidgetSync coworkers={[cook]} workspaceId={2} />)
        expect(names()).toEqual(['Cook'])
        await act(async () => void (await jest.advanceTimersByTimeAsync(1000)))
        expect(endCrewActivity).toHaveBeenCalledTimes(1)
        expect(jest.mocked(endCrewActivity).mock.invocationCallOrder[0]).toBeLessThan(jest.mocked(syncCrewActivity).mock.invocationCallOrder[0])
    })

    it('deletes the faces an older version saved at another size, and nothing else', async () => {
        mockOnDisk.push('buddy-closer-waiting.png', 'buddy-closer-waiting-1.png', faceFileName('closer', 'waiting'), 'timeline.json')
        await render(<WidgetSync coworkers={[closer]} />)
        expect(mockDeleted).toEqual(['buddy-closer-waiting.png', 'buddy-closer-waiting-1.png'])
    })

    it('draws a coworker again in the picture it now wears, and deletes the face of the former one', async () => {
        const look = { eyes: 'heart', mouth: 'cat', color: '#00b862', image: { id: 'img-1', url: 'https://pics.example/closer.png' } } as const
        mockOnDisk.push(faceFileName('closer', 'waiting'), faceFileName('closer', 'done'))
        mockToDataURL.mockClear()
        const view = await render(<WidgetSync coworkers={[closer]} />)
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        expect(mockToDataURL).not.toHaveBeenCalled()

        await view.rerender(<WidgetSync coworkers={[{ ...closer, look }]} />)
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        expect(mockOnDisk).toEqual(expect.arrayContaining([faceFileName('closer', 'waiting', look), faceFileName('closer', 'done', look)]))
        expect(mockDeleted).toEqual([faceFileName('closer', 'waiting'), faceFileName('closer', 'done')])
    })

    it('waits for the icon of a sticker before it draws the face that wears it', async () => {
        const wearing: HomeCoworker = { ...closer, look: { eyes: 'heart', mouth: 'cat', color: '#00b862', sticker: { kind: 'icon', icon: 'Rocket' } } }
        mockToDataURL.mockClear()
        const view = await render(<WidgetSync coworkers={[wearing]} />)
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        expect(mockToDataURL).not.toHaveBeenCalled()

        mockAnsweredIcons = new Map([['Rocket', '<svg/>']])
        await view.rerender(<WidgetSync coworkers={[wearing]} />)
        await act(async () => {
            jest.advanceTimersByTime(1000)
        })
        expect(mockToDataURL).toHaveBeenCalledTimes(1)
    })
})

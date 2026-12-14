import { cubesForTemplate, lookWearingCube, type BoardAgent } from '@rerun/contracts'
import { act, renderHook } from '@testing-library/react-native'

import { setCoworkerLook } from '@/api/coworker'
import { useTemplateCubes } from './useTemplateCubes'

const mockFiles = new Map<string, string>()
jest.mock('expo-file-system', () => ({
    Paths: { document: 'docs' },
    Directory: class {
        name: string
        constructor(_parent: unknown, name: string) {
            this.name = name
        }
        create() {}
    },
    File: class {
        path: string
        constructor(dir: { name: string }, name: string) {
            this.path = `${dir.name}/${name}`
        }
        get exists() {
            return mockFiles.has(this.path)
        }
        textSync() {
            return mockFiles.get(this.path) ?? ''
        }
        write(text: string) {
            mockFiles.set(this.path, text)
        }
    },
}))
const mockListed: BoardAgent[] = []
jest.mock('@/api/board', () => ({ fetchBoardAgents: jest.fn(async () => mockListed), fetchBoard: jest.fn(async () => ({ agents: mockListed })) }))
jest.mock('@/api/coworker', () => ({ fetchSavedCoworkerLook: jest.fn(async () => null), setCoworkerLook: jest.fn(async () => {}) }))
jest.mock('@/data/hub-store', () => ({ loadHub: jest.fn(async () => {}) }))
jest.mock('@/data/useBoard', () => ({ boardKey: (id: number) => `board:${id}` }))
jest.mock('@/components/coworker/CoworkerLookEditor', () => ({ hashedLook: () => ({ eyes: 'round', mouth: 'none', color: '#123456' }) }))

const agent = (id: string, name: string, templateId: string | null): BoardAgent => ({ id, name, handle: null, description: null, templateId, status: 'idle', workspaceId: 7, spaceId: 'b', disabledAt: null, disabledReason: null, look: null })
const caller = { accessToken: 't', workspaceId: 7 }

describe('useTemplateCubes', () => {
    beforeEach(() => {
        jest.useFakeTimers()
        mockFiles.clear()
    })
    afterEach(() => jest.useRealTimers())

    it('only records the first board, then dresses a coworker installed from a template a minute after it shows', async () => {
        const before = [agent('old', 'Lead Scout', 't1')]
        const { rerender } = await renderHook(({ agents }: { agents: BoardAgent[] }) => useTemplateCubes(caller, agents, true), { initialProps: { agents: before } })
        const after = [...before, agent('new', 'Lead Scout', 't2'), agent('mine', 'Notes', null)]
        mockListed.splice(0, mockListed.length, ...after)
        await rerender({ agents: after })
        expect(setCoworkerLook).not.toHaveBeenCalled()
        await act(async () => {
            jest.advanceTimersByTime(60_000)
        })
        await act(async () => {})
        const cube = cubesForTemplate(['Lead Scout'])['Lead Scout']
        expect(setCoworkerLook).toHaveBeenCalledTimes(1)
        expect(setCoworkerLook).toHaveBeenCalledWith(caller, 'new', lookWearingCube({ eyes: 'round', mouth: 'none', color: '#123456' }, cube))
        expect(JSON.parse(mockFiles.get('crew-cubed-seen-coworkers/7.json') ?? '[]')).toEqual(['old', 'new', 'mine'])
    })
})

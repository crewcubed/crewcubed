// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import type { WebContents } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { CREW_BLOCKS_IPC } from '../src/shared/crew-blocks/channels'
import { cleanAgentId, cleanDestination, fromBlocks, registerBlocksIpc } from '../src/main/crew-blocks/ipc'

const handlers = vi.hoisted(() => new Map<string, (event: { sender: unknown }, ...args: unknown[]) => unknown>())
vi.mock('electron', () => ({ ipcMain: { handle: (channel: string, handler: (event: { sender: unknown }, ...args: unknown[]) => unknown) => handlers.set(channel, handler) } }))

const contents = (id: number) => ({ id }) as unknown as WebContents

const views = () => ({ view: () => ({ view: 'board' as const, split: true }), windowStatus: () => ({ state: 'front' as const, onBattery: true, seasonalThemes: true as boolean | null }), setView: vi.fn(), dragDivider: vi.fn() })

describe('Blocks IPC', () => {
    it('answers the Blocks window only', () => {
        const blocks = contents(1)
        expect(fromBlocks(blocks, blocks)).toBe(true)
        expect(fromBlocks(contents(2), blocks)).toBe(false)
        expect(fromBlocks(blocks, null)).toBe(false)
        expect(fromBlocks(null, blocks)).toBe(false)
    })
    it('takes plain, bounded agent ids', () => {
        expect(cleanAgentId('agent-1')).toBe('agent-1')
        for (const raw of ['', 'x'.repeat(101), 5, null, {}]) expect(cleanAgentId(raw)).toBeNull()
    })
    it('sends a person only to an agent\'s chat or the main window', () => {
        expect(cleanDestination({ kind: 'agent', agentId: 'chase' })).toEqual({ kind: 'agent', agentId: 'chase' })
        expect(cleanDestination({ kind: 'box', agentId: 'ignored' })).toEqual({ kind: 'box' })
        for (const raw of [null, 'box', { kind: 'agent' }, { kind: 'agent', agentId: 'x'.repeat(101) }, { kind: 'agent', agentId: 7 }, { kind: 'delete', agentId: 'chase' }, { kind: 'url', href: 'https://example.com' }]) expect(cleanDestination(raw)).toBeNull()
    })
    it('takes a person there only when the Blocks window asks', () => {
        const blocks = contents(1)
        const openAgent = vi.fn()
        const showMain = vi.fn()
        registerBlocksIpc(() => blocks, () => null, { snapshot: () => null, locale: () => 'en', openAgent, showMain, ...views() })
        const takeMeThere = handlers.get(CREW_BLOCKS_IPC.takeMeThere)!
        takeMeThere({ sender: contents(2) }, { kind: 'agent', agentId: 'chase' })
        takeMeThere({ sender: contents(2) }, { kind: 'box' })
        takeMeThere({ sender: blocks }, { kind: 'url', href: 'https://example.com' })
        expect(openAgent).not.toHaveBeenCalled()
        expect(showMain).not.toHaveBeenCalled()
        takeMeThere({ sender: blocks }, { kind: 'agent', agentId: 'chase' })
        takeMeThere({ sender: blocks }, { kind: 'box' })
        // The rest is done in the main app: both leave Crew HQ view, and the agent's chat opens.
        expect(openAgent).toHaveBeenCalledWith('chase')
        expect(showMain).toHaveBeenCalledTimes(2)
    })
    it('lets Crew HQ and the bar read and set the view, and only Crew HQ drag the divider', () => {
        const blocks = contents(1)
        const bar = contents(3)
        const view = views()
        registerBlocksIpc(() => blocks, () => bar, { snapshot: () => null, locale: () => 'en', openAgent: vi.fn(), showMain: vi.fn(), ...view })
        const setView = handlers.get(CREW_BLOCKS_IPC.setView)!
        const dragDivider = handlers.get(CREW_BLOCKS_IPC.dragDivider)!
        setView({ sender: contents(2) }, 'board')
        setView({ sender: bar }, 'grid')
        dragDivider({ sender: bar }, 400, true)
        dragDivider({ sender: blocks }, 'wide', true)
        expect(view.setView).not.toHaveBeenCalled()
        expect(view.dragDivider).not.toHaveBeenCalled()
        setView({ sender: bar }, 'board')
        setView({ sender: blocks }, 'conversation')
        dragDivider({ sender: blocks }, 400, true)
        expect(view.setView.mock.calls).toEqual([['board'], ['conversation']])
        expect(view.dragDivider).toHaveBeenCalledWith(400, true)
        expect(handlers.get(CREW_BLOCKS_IPC.view)!({ sender: contents(2) })).toEqual({ view: 'conversation', split: false })
        expect(handlers.get(CREW_BLOCKS_IPC.view)!({ sender: bar })).toEqual({ view: 'board', split: true })
    })
    it('tells only Crew HQ the window state and power source', () => {
        const blocks = contents(1)
        registerBlocksIpc(() => blocks, () => contents(3), { snapshot: () => null, locale: () => 'en', openAgent: vi.fn(), showMain: vi.fn(), ...views() })
        const windowStatus = handlers.get(CREW_BLOCKS_IPC.windowStatus)!
        expect(windowStatus({ sender: blocks })).toEqual({ state: 'front', onBattery: true, seasonalThemes: true })
        expect(windowStatus({ sender: contents(3) })).toBeNull()
    })
})

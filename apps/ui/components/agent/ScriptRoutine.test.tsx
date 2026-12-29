// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineRun } from '@/lib/engine/types'
import { LINEAR_BUDGET_MS } from '@/test/time-budget'

const actions = vi.hoisted(() => ({ output: null as ((text: string) => void) | null }))

vi.mock('motion/react', async () => (await import('@/test/motion-mock')).motionMock())
vi.mock('@/app/api/_actions/agent-routines.actions', () => ({
    listScriptRunsAction: async () => [{ id: 'run-1', status: 'done', exitCode: 0, startedAt: '2026-12-26T08:00:00Z' } as unknown as EngineRun],
    getScriptRunOutputAction: () => new Promise<string>(resolve => (actions.output = resolve)),
}))

const { ScriptLastRunCard } = await import('./ScriptRoutine')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    actions.output = null
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
})

async function cardPrinting(output: string): Promise<number> {
    await act(async () => root.render(createElement(ScriptLastRunCard, { agentId: 'agent-1', slug: 'sync-prices', onShowHistory: () => {} })))
    await act(async () => {})
    const started = performance.now()
    await act(async () => actions.output!(output))
    return performance.now() - started
}

describe('ScriptLastRunCard', () => {
    it('shows the last lines the run printed, without the line breaks it ended on', async () => {
        await cardPrinting('one\ntwo\nthree\nfour\n\n')
        expect(container.querySelector('pre')?.textContent).toBe('…\ntwo\nthree\nfour')
    })

    it('reads an output of line breaks that ends on a word in one pass', async () => {
        expect(await cardPrinting('\n'.repeat(100_000) + 'x')).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

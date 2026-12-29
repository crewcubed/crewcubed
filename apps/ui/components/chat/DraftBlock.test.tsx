// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LINEAR_BUDGET_MS } from '@/test/time-budget'

vi.mock('motion/react', async () => (await import('@/test/motion-mock')).motionMock())

const { DraftBlock } = await import('./DraftBlock')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
})

const draft = (code: string) => createElement(DraftBlock, { code, language: 'draft', isIncomplete: false })

describe('DraftBlock', () => {
    it('shows the draft without the line breaks it ends on', () => {
        act(() => root.render(draft('Hi Jane,\n\nSee you Monday.\n\n\n')))
        expect(container.querySelector('[data-streamdown="code-block-body"]')?.textContent).toBe('Hi Jane,\n\nSee you Monday.')
    })

    it('reads a draft of line breaks that ends on a word in one pass', () => {
        act(() => root.render(draft('warm\n')))
        const code = '\n'.repeat(100_000) + 'x'
        const started = performance.now()
        act(() => root.render(draft(code)))
        expect(performance.now() - started).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

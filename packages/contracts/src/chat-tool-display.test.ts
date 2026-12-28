import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '../test/time-budget'
import { ranToolName, toolImagePathOf } from './chat-tool-display.js'

describe('toolImagePathOf', () => {
    it('reads the image vision_analyze opens, from the start of the call', () => {
        expect(toolImagePathOf('vision_analyze', { imagePath: 'reports/board.png', prompt: 'What is on it?' }, false)).toBe('reports/board.png')
    })

    it('reads a browser screenshot only once the step is done', () => {
        const input = { url: 'https://rerun.build', screenshotPath: 'screenshots/home.jpg' }
        expect(toolImagePathOf('browser_navigate', input, false)).toBeNull()
        expect(toolImagePathOf('browser_navigate', input, true)).toBe('screenshots/home.jpg')
        expect(toolImagePathOf('browser_navigate', { url: 'https://rerun.build' }, true)).toBeNull()
    })

    it('reads a file fs_read opens only when it is an image', () => {
        expect(toolImagePathOf('fs_read', { path: 'photos/Logo.WEBP' }, true)).toBe('photos/Logo.WEBP')
        expect(toolImagePathOf('fs_read', { path: 'notes/todo.txt' }, true)).toBeNull()
    })

    it('finds nothing for another tool or an empty input', () => {
        expect(toolImagePathOf('shell_exec', { path: 'a.png' }, true)).toBeNull()
        expect(toolImagePathOf('vision_analyze', undefined, true)).toBeNull()
        expect(toolImagePathOf('vision_analyze', { imagePath: 42 }, true)).toBeNull()
    })
})

describe('ranToolName', () => {
    it('names a step after the tool an app ran, under the prefix of the call', () => {
        expect(ranToolName('mcp__linkup__run_tool', { tool: 'linkup_search' })).toBe('mcp__linkup__search')
        expect(ranToolName('linkup_run_tool', { tool: 'mcp__linkup__search' })).toBe('linkup_search')
        expect(ranToolName('linkup_run_tool', {})).toBe('linkup_run_tool')
    })

    it('reads a long run of underscores in one pass', () => {
        expect(elapsedMs(() => ranToolName('a' + '_'.repeat(100_000) + 'b_run_tool', { tool: 'x' }))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})

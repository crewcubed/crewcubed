import { describe, expect, it } from 'vitest'
import { withoutCodeFence } from './turn.js'

// The fence as it was taken off before, kept to check the reading did not move.
const withoutCodeFenceBefore = (text: string) => /^\s*```(?:json)?\s*\n([\s\S]*?)\n\s*```\s*$/.exec(text)?.[1] ?? text

const SAMPLES = [
    '```json\n{"ok":true}\n```',
    '  \n```\n{"ok":true}\n```  \n',
    '```json  \n\n  {"a":1}\n\n  ```',
    '```\n\n```',
    '```\n \n \n```',
    '```\n```',
    '```json{"a":1}\n```',
    '```js\n{}\n```',
    '{"ok":true}',
    '```\r\n{"a":1}\r\n```\r\n',
    '```\n{"a":"```"}\n```',
    'text ```\n{}\n```',
]

// Every short mix of fences, line breaks, spaces and content, plus the samples above.
function* texts(): Generator<string> {
    yield* SAMPLES
    const parts = ['```', 'json', '\n', ' ', '\r', 'a', '`']
    for (const a of parts) for (const b of parts) for (const c of parts) for (const d of parts) for (const e of parts) yield `${a}${b}${c}${d}${e}`
}

describe('withoutCodeFence', () => {
    it('takes off the fence a model wrapped its answer in', () => {
        expect(withoutCodeFence('```json\n{"ok":true}\n```')).toBe('{"ok":true}')
        expect(withoutCodeFence('{"ok":true}')).toBe('{"ok":true}')
    })

    it('reads every text as before', () => {
        for (const text of texts()) expect(withoutCodeFence(text), JSON.stringify(text)).toBe(withoutCodeFenceBefore(text))
    })

    it('reads a long run of line breaks in one pass', () => {
        for (const text of [`\`\`\`${'\n'.repeat(100_000)}x`, `\`\`\`\n${'\n'.repeat(100_000)}\`\`\`x`]) {
            const started = performance.now()
            withoutCodeFence(text)
            expect(performance.now() - started).toBeLessThan(250)
        }
    })
})

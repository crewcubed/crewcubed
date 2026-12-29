import { vi } from 'vitest'

const answer = vi.hoisted(() => ({ next: undefined as (() => Promise<{ text: string }>) | undefined }))

vi.mock('ai', async importOriginal => {
    const actual = await importOriginal<typeof import('ai')>()
    return { ...actual, generateText: () => answer.next!() }
})

const { describe, expect, it } = await import('vitest')
const { z } = await import('zod')
const { NoObjectGeneratedError } = await import('ai')
const { fencedBody, generateStructured } = await import('./structured.js')
const { LINEAR_BUDGET_MS } = await import('../../../../packages/contracts/test/time-budget.js')

const schema = z.object({ name: z.string(), body: z.string() })
const model = 'test-model' as never
const prompt = 'Write it.'

describe('generateStructured', () => {
    // The Claude Code CLI answers a schema through a tool call, so the step finishes on
    // `tool-calls` and the SDK never fills `output`: the JSON is only in the text.
    it('reads the object from the text when the SDK produced no output', async () => {
        answer.next = async () => ({ text: '{"name":"Publishing","body":"Draft, review, publish."}' })
        expect(await generateStructured({ model, schema, prompt })).toEqual({ name: 'Publishing', body: 'Draft, review, publish.' })
    })

    it('tolerates a fenced answer', async () => {
        answer.next = async () => ({ text: '```json\n{"name":"Publishing","body":"Draft."}\n```' })
        expect(await generateStructured({ model, schema, prompt })).toEqual({ name: 'Publishing', body: 'Draft.' })
    })

    it('tolerates prose around the object', async () => {
        answer.next = async () => ({ text: 'Here it is:\n{"name":"Publishing","body":"Draft."}\nDone.' })
        expect(await generateStructured({ model, schema, prompt })).toEqual({ name: 'Publishing', body: 'Draft.' })
    })

    // An API provider validates on its own and throws with the raw text attached.
    it('recovers the object an API provider rejected for its fences', async () => {
        answer.next = async () => {
            throw new NoObjectGeneratedError({ message: 'No object generated', text: '```json\n{"name":"Publishing","body":"Draft."}\n```', response: undefined, usage: undefined, finishReason: 'stop' } as never)
        }
        expect(await generateStructured({ model, schema, prompt })).toEqual({ name: 'Publishing', body: 'Draft.' })
    })

    it('rethrows the provider error when its text holds nothing usable', async () => {
        answer.next = async () => {
            throw new NoObjectGeneratedError({ message: 'No object generated', text: 'I cannot do that.', response: undefined, usage: undefined, finishReason: 'stop' } as never)
        }
        await expect(generateStructured({ model, schema, prompt })).rejects.toThrow('No object generated')
    })

    it('fails on text that holds no object', async () => {
        answer.next = async () => ({ text: 'Sure, what would you like the skill to say?' })
        await expect(generateStructured({ model, schema, prompt })).rejects.toThrow('no JSON object')
    })

    it('reads an answer that opens a fence on a long run of spaces in one pass', async () => {
        answer.next = async () => ({ text: `\`\`\`${' '.repeat(2_500)}x` })
        const started = performance.now()
        await expect(generateStructured({ model, schema, prompt })).rejects.toThrow('no JSON object')
        expect(performance.now() - started).toBeLessThan(LINEAR_BUDGET_MS)
    })

    it('fails on an object that misses the schema', async () => {
        answer.next = async () => ({ text: '{"name":"Publishing"}' })
        await expect(generateStructured({ model, schema, prompt })).rejects.toThrow()
    })
})

describe('fencedBody', () => {
    // The fence as it was read before, kept to check the reading did not move.
    const fencedBodyBefore = (text: string) => text.match(/^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/)?.[1]

    it('reads what a fence holds, and nothing out of unfenced text', () => {
        expect(fencedBody('```json\n{"a":1}\n```')).toBe('{"a":1}')
        expect(fencedBody(' ```{"a":1}``` ')).toBe('{"a":1}')
        expect(fencedBody('{"a":1}')).toBeUndefined()
    })

    it('reads every short mix of fences, spaces and content as before', () => {
        const parts = ['```', 'json', '\n', ' ', 'a', '`', 'js']
        for (const a of parts) for (const b of parts) for (const c of parts) for (const d of parts) for (const e of parts) {
            const text = `${a}${b}${c}${d}${e}`
            expect(fencedBody(text), JSON.stringify(text)).toBe(fencedBodyBefore(text))
        }
    })

    it('reads a long run of spaces in one pass', () => {
        const started = performance.now()
        fencedBody(`\`\`\`${' '.repeat(100_000)}x`)
        expect(performance.now() - started).toBeLessThan(250)
    })
})

import { describe, expect, it } from 'vitest'

import { readCapped, readHead, readTextCapped } from './capped-read.js'

const KB = 1024

// A body that never ends, counting what its reader pulled: the proof a read stopped at its cap.
function endlessBody(chunkBytes = 64 * KB): { stream: ReadableStream<Uint8Array>; pulled: () => number; cancelled: () => boolean } {
    let pulled = 0
    let cancelled = false
    const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
            pulled += chunkBytes
            controller.enqueue(new Uint8Array(chunkBytes).fill(0x20))
        },
        cancel() {
            cancelled = true
        },
    })
    return { stream, pulled: () => pulled, cancelled: () => cancelled }
}

const bodyOf = (text: string) => new Response(text).body!

describe('readCapped', () => {
    it('stops an endless body at its cap and lets the reader go', async () => {
        const body = endlessBody()
        expect(await readCapped(body.stream, 256 * KB)).toBeNull()
        expect(body.pulled()).toBeLessThanOrEqual(256 * KB + 64 * KB)
        await Promise.resolve()
        expect(body.cancelled()).toBe(true)
    })

    it('reads a body up to its cap whole', async () => {
        const bytes = await readCapped(bodyOf('a'.repeat(1000)), 1000)
        expect(bytes?.byteLength).toBe(1000)
    })
})

describe('readHead', () => {
    it('keeps the first bytes of a body past its cap', async () => {
        const body = endlessBody()
        const head = await readHead(body.stream, 100 * KB)
        expect(head).toMatchObject({ truncated: true })
        expect(head.bytes.byteLength).toBe(100 * KB)
    })

    it('reads a smaller body whole', async () => {
        expect(await readHead(bodyOf('hello'), 100)).toEqual({ bytes: new TextEncoder().encode('hello'), truncated: false })
    })
})

describe('readTextCapped', () => {
    it('refuses a declared length past the cap without reading', async () => {
        const body = endlessBody()
        const request = new Request('http://hub.test', { method: 'POST', body: body.stream, headers: { 'content-length': String(10 * 1024 * KB) }, duplex: 'half' } as RequestInit)
        expect(await readTextCapped(request, 64 * KB)).toBeNull()
        expect(body.pulled()).toBeLessThanOrEqual(64 * KB)
    })

    it('stops a body that says nothing of its length', async () => {
        const body = endlessBody()
        const request = new Request('http://hub.test', { method: 'POST', body: body.stream, duplex: 'half' } as RequestInit)
        expect(await readTextCapped(request, 64 * KB)).toBeNull()
        expect(body.pulled()).toBeLessThanOrEqual(128 * KB)
    })

    it('decodes a body within the cap, a character split across chunks included', async () => {
        const bytes = new TextEncoder().encode('héllo')
        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(bytes.subarray(0, 2))
                controller.enqueue(bytes.subarray(2))
                controller.close()
            },
        })
        expect(await readTextCapped(new Request('http://hub.test', { method: 'POST', body: stream, duplex: 'half' } as RequestInit), 100)).toBe('héllo')
    })

    it('reads an empty body as an empty string', async () => {
        expect(await readTextCapped(new Request('http://hub.test', { method: 'POST' }), 100)).toBe('')
    })
})

// A body that never ends, counting what its reader pulled: the proof a read stopped at its cap.
export function endlessBody(chunkBytes = 64 * 1024, fill = 0x20): { stream: ReadableStream<Uint8Array>; pulled: () => number; cancelled: () => boolean } {
    let pulled = 0
    let cancelled = false
    const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
            pulled += chunkBytes
            controller.enqueue(new Uint8Array(chunkBytes).fill(fill))
        },
        cancel() {
            cancelled = true
        },
    }, { highWaterMark: 0 })
    return { stream, pulled: () => pulled, cancelled: () => cancelled }
}

export function streamedRequest(url: string, stream: ReadableStream<Uint8Array>, headers: Record<string, string> = {}): Request {
    return new Request(url, { method: 'POST', body: stream, headers, duplex: 'half' } as RequestInit)
}

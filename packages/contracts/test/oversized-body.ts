// A body far larger than any cap, made on demand: `pulled()` says how much of it the code under test
// actually read, which is what a cap is judged by.
export const OVERSIZED_CHUNK_BYTES = 64 * 1024

export function countingStream(totalBytes: number, fill = 0x61): { stream: ReadableStream<Uint8Array>; pulled: () => number } {
    let sent = 0
    const chunk = new Uint8Array(OVERSIZED_CHUNK_BYTES).fill(fill)
    const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
            if (sent >= totalBytes) return controller.close()
            sent += chunk.byteLength
            controller.enqueue(chunk)
        },
    })
    return { stream, pulled: () => sent }
}

export function oversizedRequest(url: string, totalBytes: number, headers: Record<string, string> = {}): { request: Request; pulled: () => number } {
    const { stream, pulled } = countingStream(totalBytes)
    const request = new Request(url, { method: 'POST', headers, body: stream, duplex: 'half' } as RequestInit)
    return { request, pulled }
}

export const FIFTY_MB = 50 * 1024 * 1024

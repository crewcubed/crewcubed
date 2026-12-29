import { bestEffort } from './best-effort.js'

type HeadRead ={ bytes: Uint8Array<ArrayBuffer>; truncated: boolean }

// The first `maxBytes` of a body, for a reader that can do with the start of something longer. The
// reader is let go without waiting: Next tees the body of a fetch, and cancelling one branch of a tee
// only settles once the other is cancelled too, so an awaited cancel would hang (RER-893).
export async function readHead(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<HeadRead> {
    const reader = stream.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
        const { done, value } = await reader.read()
        if (done) return { bytes: joined(chunks, size), truncated: false }
        if (size + value.byteLength > maxBytes) {
            chunks.push(value.subarray(0, maxBytes - size))
            bestEffort(reader.cancel(), 'discard a capped read')
            return { bytes: joined(chunks, maxBytes), truncated: true }
        }
        chunks.push(value)
        size += value.byteLength
    }
}

function joined(chunks: Uint8Array[], size: number): Uint8Array<ArrayBuffer> {
    const only = chunks.length === 1 ? chunks[0]! : null
    if (only && only.byteLength === size && only.buffer instanceof ArrayBuffer) return only as Uint8Array<ArrayBuffer>
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
        bytes.set(chunk, offset)
        offset += chunk.byteLength
    }
    return bytes
}

// The whole body, or null as soon as it passes `maxBytes`: whatever it announced, it is counted.
export async function readCapped(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
    const read = await readHead(stream, maxBytes)
    return read.truncated ? null : read.bytes
}

export function announcesMoreThan(source: Request | Response, maxBytes: number): boolean {
    return Number(source.headers.get('content-length') ?? 0) > maxBytes
}

// The text of a request, or null when it is longer than `maxBytes`. A length announced past the cap is
// refused before a byte is read, and the body is left as it was.
export async function readTextCapped(req: Request, maxBytes: number): Promise<string | null> {
    if (!req.body) return ''
    if (announcesMoreThan(req, maxBytes)) return null
    const bytes = await readCapped(req.body, maxBytes)
    return bytes === null ? null : new TextDecoder().decode(bytes)
}

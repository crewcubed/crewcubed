import { readTextCapped } from '@rerun/contracts'

// /api/llm sits outside the proxy's size cap, and images travel inline: above the largest request a
// model provider takes, far under what would strain the hub.
export const LLM_BODY_MAX_BYTES = 64 * 1024 * 1024

// The JSON a box sends to a model route, or the answer that refuses it.
export async function readModelRequestBody(req: Request): Promise<Record<string, unknown> | Response> {
    const text = await readTextCapped(req, LLM_BODY_MAX_BYTES)
    if (text === null) return Response.json({ error: 'Request too large' }, { status: 413 })
    try {
        return JSON.parse(text) as Record<string, unknown>
    } catch {
        return Response.json({ error: 'Invalid JSON' }, { status: 400 })
    }
}

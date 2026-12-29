import { readTextCapped } from '@rerun/contracts'
import { getAppOrigin } from '@/lib/app-origin'
import { workspaceStableUrl } from '@/lib/brand/workspace'
import { triggerPath } from './trigger-path'

export const MAX_TRIGGER_BODY_BYTES = 1_048_576

// Null means too large; a body that breaks off while it is read counts as empty.
export async function readBodyCapped(req: Request, maxBytes: number): Promise<string | null> {
    try {
        return await readTextCapped(req, maxBytes)
    } catch {
        return ''
    }
}

const MAX_FORWARDED_HEADERS = 64
const MAX_FORWARDED_HEADER_CHARS = 8_192

// What the engine needs of the caller's headers: the signature and delivery id a trigger may be set to
// read. The browser session never belongs to a webhook, so the cookies stay here.
export function forwardedHeaders(headers: Headers): Record<string, string> {
    const kept: Record<string, string> = {}
    let count = 0
    for (const [name, value] of headers) {
        if (name === 'cookie' || value.length > MAX_FORWARDED_HEADER_CHARS) continue
        if (++count > MAX_FORWARDED_HEADERS) break
        kept[name] = value
    }
    return kept
}

// The public URL of a trigger, built server-side. TriggerUrlField builds the same path in the
// browser from window.location.origin instead: the origin the user is looking at is the one they
// should paste into the other service. An organization's is its default address, which a domain of
// its own that comes and goes does not break.
export async function triggerWebhookUrl(agentId: string, workspaceId: number, slug: string, token: string): Promise<string> {
    const origin = (await workspaceStableUrl(workspaceId)) ?? (await getAppOrigin())
    return `${origin}${triggerPath(agentId, workspaceId, slug, token)}`
}

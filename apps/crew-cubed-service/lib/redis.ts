// The service's Upstash Redis store (Vercel's Upstash for Redis integration: KV_REST_API_URL and
// KV_REST_API_TOKEN). One command per request, answered as { result }; a script runs as one EVAL.
export type RedisConfig = { url: string; token: string; fetch?: typeof fetch }

export type Redis = (command: (string | number)[]) => Promise<unknown>

export class StoreDown extends Error {
    constructor() {
        super('Store unavailable')
    }
}

export function upstash(config: RedisConfig): Redis {
    const send = config.fetch ?? fetch
    return async command => {
        const res = await send(config.url, { method: 'POST', headers: { authorization: `Bearer ${config.token}`, 'content-type': 'application/json' }, body: JSON.stringify(command), signal: AbortSignal.timeout(10_000) }).catch(() => null)
        const data = res ? ((await res.json().catch(() => null)) as { result?: unknown; error?: unknown } | null) : null
        if (!res?.ok || !data || data.error !== undefined) throw new StoreDown()
        return data.result
    }
}

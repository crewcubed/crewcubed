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

// Chief's install markers (chief-tools.ts, crew_install_template): kept a day, so a timed-out install's
// members are still Chief's to switch off when he is asked again.
export const INSTALL_MARKER_SECONDS = 86_400

export function installMarkers(redis: Redis) {
    const key = (workspaceId: number, templateId: string) => `chiefinstall:v1:${workspaceId}:${templateId}`
    return {
        has: async (workspaceId: number, templateId: string) => (await redis(['EXISTS', key(workspaceId, templateId)])) === 1,
        set: async (workspaceId: number, templateId: string) => {
            await redis(['SET', key(workspaceId, templateId), '1', 'EX', INSTALL_MARKER_SECONDS])
        },
        clear: async (workspaceId: number, templateId: string) => {
            await redis(['DEL', key(workspaceId, templateId)])
        },
    }
}

// [CREW-CUBED] Pins that follow the person (docs/crew-cubed/conversation-order.md, step 2): one list per
// person and workspace, kept in the Upstash Redis store of the service's Vercel project.
import { cleanPins, PINS_MAX, savePinsSchema, type PinList } from '@rerun/contracts'

import { ServiceError } from './errors.js'
import type { Caller } from './identity.js'

type StoreConfig = { url: string; token: string; fetch?: typeof fetch }

type PinStore = {
    get(key: string): Promise<PinList | null>
    // Saves `next` only while the stored version is still `expected` (0 when nothing is stored).
    swap(key: string, expected: number, next: PinList): Promise<boolean>
}

const EMPTY: PinList = { pins: [], version: 0 }

// Compare and set in one step on the store, so two devices saving at once cannot both win. A stored
// value it cannot read counts as version 0, as readStored does, so a save always gets past it.
const SWAP_SCRIPT = `local stored = redis.call('GET', KEYS[1])
local version = 0
if stored then
  local ok, value = pcall(cjson.decode, stored)
  if ok and type(value) == 'table' and type(value.version) == 'number' then version = value.version end
end
if version ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
return 1`

const pinsKey = (caller: Caller): string => `pins:v1:${caller.workspaceId}:${caller.userId}`

// Read leniently, with the version the swap script sees: a value a newer rule would refuse keeps its
// version and the ids that still pass, so the next save replaces it instead of failing for good.
function readStored(raw: unknown): PinList | null {
    if (typeof raw !== 'string') return null
    let value: unknown
    try {
        value = JSON.parse(raw)
    } catch {
        return EMPTY
    }
    if (!value || typeof value !== 'object') return EMPTY
    const { pins, version } = value as { pins?: unknown; version?: unknown }
    const ids = Array.isArray(pins) ? pins.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64).slice(0, PINS_MAX) : []
    return { pins: ids, version: typeof version === 'number' && Number.isInteger(version) && version >= 0 ? version : 0 }
}

export function upstashStore(config: StoreConfig): PinStore {
    const send = config.fetch ?? fetch
    const run = async (command: (string | number)[]): Promise<unknown> => {
        const res = await send(config.url, { method: 'POST', headers: { authorization: `Bearer ${config.token}`, 'content-type': 'application/json' }, body: JSON.stringify(command), signal: AbortSignal.timeout(10_000) }).catch(() => null)
        const data = res ? ((await res.json().catch(() => null)) as { result?: unknown; error?: unknown } | null) : null
        if (!res?.ok || !data || data.error !== undefined) throw new ServiceError('storeUnavailable', 'Crew Cubed could not reach your pins. Try again in a moment.')
        return data.result
    }
    return {
        get: async key => readStored(await run(['GET', key])),
        swap: async (key, expected, next) => (await run(['EVAL', SWAP_SCRIPT, 1, key, expected, JSON.stringify(next)])) === 1,
    }
}

export async function getPins(store: PinStore, caller: Caller): Promise<PinList> {
    return (await store.get(pinsKey(caller))) ?? EMPTY
}

export async function storePins(store: PinStore, caller: Caller, body: unknown): Promise<PinList> {
    const parsed = savePinsSchema.safeParse(body)
    if (!parsed.success) throw new ServiceError('badInput', parsed.error.issues[0]?.message ?? 'The request is not valid.')
    const next: PinList = { pins: cleanPins(parsed.data.pins), version: parsed.data.version + 1 }
    if (!(await store.swap(pinsKey(caller), parsed.data.version, next))) throw new ServiceError('pinsChanged', 'Your pins changed on another device. Showing them now.')
    return next
}

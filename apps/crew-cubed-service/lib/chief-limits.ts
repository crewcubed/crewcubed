// How much Chief's tools may do (docs/crew-cubed/chief-powers.md, "Limits"): per workspace 30 tool calls a
// minute and 1,000 a day; per chief key 90 hub calls a minute across all workspaces, below the hub's 120.
// Fixed windows by epoch minute and UTC day, counted in one script so a key never lives without its TTL.
import { ChiefRefusal } from './chief-errors.js'
import type { Redis } from './redis.js'

export const LIMITS = { toolCallsPerMinute: 30, toolCallsPerDay: 1_000, hubCallsPerMinute: 90 } as const

const MINUTE_TTL = 120
const DAY_TTL = 172_800

// KEYS: the counters. ARGV: one increment per key, then one TTL per key. Answers the new counts.
export const COUNT_SCRIPT = `local out = {}
local n = #KEYS
for i = 1, n do
  local by = tonumber(ARGV[i])
  local count = redis.call('INCRBY', KEYS[i], by)
  if count == by or redis.call('TTL', KEYS[i]) == -1 then redis.call('EXPIRE', KEYS[i], tonumber(ARGV[n + i])) end
  out[i] = count
end
return out`

const minuteOf = (now: Date) => Math.floor(now.getTime() / 60_000)
const dayOf = (now: Date) => now.toISOString().slice(0, 10)

async function count(redis: Redis, entries: { key: string; by: number; ttl: number }[]): Promise<number[]> {
    const result = await redis(['EVAL', COUNT_SCRIPT, entries.length, ...entries.map(e => e.key), ...entries.map(e => e.by), ...entries.map(e => e.ttl)])
    if (!Array.isArray(result)) throw new ChiefRefusal('storeDown')
    return result.map(Number)
}

// One tool call of a workspace. A refused call still counts.
export async function countToolCall(redis: Redis, workspaceId: number, now: Date): Promise<void> {
    const [minute = 0, day = 0] = await count(redis, [
        { key: `chiefrl:v1:ws:${workspaceId}:m:${minuteOf(now)}`, by: 1, ttl: MINUTE_TTL },
        { key: `chiefrl:v1:ws:${workspaceId}:d:${dayOf(now)}`, by: 1, ttl: DAY_TTL },
    ])
    if (minute > LIMITS.toolCallsPerMinute || day > LIMITS.toolCallsPerDay) throw new ChiefRefusal('limited')
}

// Takes hub calls from the chief key's minute before they are made.
export function hubBudget(redis: Redis, now: () => Date): (hubCalls: number) => Promise<void> {
    return async hubCalls => {
        const [used = 0] = await count(redis, [{ key: `chiefrl:v1:key:m:${minuteOf(now())}`, by: hubCalls, ttl: MINUTE_TTL }])
        if (used > LIMITS.hubCallsPerMinute) throw new ChiefRefusal('limited')
    }
}

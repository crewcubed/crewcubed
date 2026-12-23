// How much Chief's tools may do (docs/crew-cubed/chief-powers.md, "Limits"): per workspace 30 tool calls a
// minute, 40 hub calls a minute, 1,000 a day and 40 requests for an admin a day; per chief key 75 hub calls a minute for the
// tools of all workspaces and 40 for approvals, which no Chief can use up. Together they stay below the hub's 120.
// Fixed windows by epoch minute and UTC day, counted in one script so a key never lives without its TTL.
import { ChiefRefusal } from './chief-errors.js'
import type { Redis } from './redis.js'

export const LIMITS = { toolCallsPerMinute: 30, toolCallsPerDay: 1_000, requestsPerDay: 40, workspaceHubCallsPerMinute: 40, hubCallsPerMinute: 75, approvalHubCallsPerMinute: 40 } as const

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

// One new request for an admin: a flood of cards gets tapped through.
export async function countRequest(redis: Redis, workspaceId: number, now: Date): Promise<void> {
    const [day = 0] = await count(redis, [{ key: `chiefrl:v1:ws:${workspaceId}:requests:${dayOf(now)}`, by: 1, ttl: DAY_TTL }])
    if (day > LIMITS.requestsPerDay) throw new ChiefRefusal('refused', 'Too many changes were asked for today. Give the person the steps from crew-cubed-app-guide instead.')
}

// Takes hub calls from the chief key's minute before they are made, the workspace's share first: one over its share
// takes nothing from the others.
export function hubBudget(redis: Redis, workspaceId: number, now: () => Date): (hubCalls: number) => Promise<void> {
    return async hubCalls => {
        await take(redis, `chiefrl:v1:ws:${workspaceId}:hub:m:${minuteOf(now())}`, hubCalls, LIMITS.workspaceHubCallsPerMinute)
        await take(redis, `chiefrl:v1:key:m:${minuteOf(now())}`, hubCalls, LIMITS.hubCallsPerMinute)
    }
}

export function approvalBudget(redis: Redis, now: () => Date): (hubCalls: number) => Promise<void> {
    return hubCalls => take(redis, `chiefrl:v1:approvals:m:${minuteOf(now())}`, hubCalls, LIMITS.approvalHubCallsPerMinute)
}

async function take(redis: Redis, key: string, by: number, max: number): Promise<void> {
    const [used = 0] = await count(redis, [{ key, by, ttl: MINUTE_TTL }])
    if (used > max) throw new ChiefRefusal('limited')
}

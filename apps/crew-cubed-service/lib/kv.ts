// The upgrades' commands on the service's Upstash store (lib/redis.ts), a store that cannot be reached
// answering `storeUnavailable` with the screen's own words.
import { ServiceError } from './errors.js'
import { StoreDown, upstash, type RedisConfig } from './redis.js'

export type KvCommand = (command: (string | number)[]) => Promise<unknown>

export function upstashCommands(config: RedisConfig, unreachable: string): KvCommand {
    const redis = upstash(config)
    return async command => {
        try {
            return await redis(command)
        } catch (err) {
            if (err instanceof StoreDown) throw new ServiceError('storeUnavailable', unreachable)
            throw err
        }
    }
}

const TEST_PREFIX = 'upgrades:v1:'
const LIVE_PREFIX = 'upgrades:live:v1:'
const PAY_LINK_PREFIX = 'upgrades:v1:pay:'

// Preview and production share one store, so a live key keeps its upgrades apart from what test keys
// saved: a test-mode customer, subscription or credit owed never reaches live Stripe (2026-12-17, a
// test customer made the first live checkout fail). Pay links are one-time random ids and stay shared.
export function forStripeMode(kv: KvCommand, live: boolean): KvCommand {
    if (!live) return kv
    return command => {
        const [name, key, ...rest] = command
        if (typeof key !== 'string' || !key.startsWith(TEST_PREFIX) || key.startsWith(PAY_LINK_PREFIX)) return kv(command)
        return kv([name, `${LIVE_PREFIX}${key.slice(TEST_PREFIX.length)}`, ...rest])
    }
}

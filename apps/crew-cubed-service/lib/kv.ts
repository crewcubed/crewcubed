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

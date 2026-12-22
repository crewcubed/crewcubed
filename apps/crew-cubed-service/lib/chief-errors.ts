// What Chief's tools answer when they refuse. Kept apart from the phone's error codes, which shipped phones
// parse. Every text is read by Chief: Crew Cubed words only (chief/chief.test.ts checks them).
import { HubBusy, HubNotFound } from './hub.js'
import { ServiceError } from './errors.js'
import { StoreDown } from './redis.js'

export const CHIEF_TEXTS = {
    paused: 'Crew Cubed tools are paused right now. Give the person the steps from crew-cubed-app-guide instead.',
    busy: 'Crew Cubed is busy. Try again in a minute.',
    limited: 'Crew Cubed tools have been used a lot just now. Try again in a minute, or give the steps from crew-cubed-app-guide.',
    notActive: 'This workspace is not active, so Crew Cubed tools cannot change it.',
    storeDown: 'Crew Cubed could not check this request. Try again in a minute.',
    installPending: 'The install may still be finishing. Wait a minute and look at the Dept. before adding it again.',
    createPending: 'The Crew Member may still be being made. Wait a minute and look at the Dept. before making it again.',
    badInput: 'The request is not valid.',
    unknownTool: 'There is no Crew Cubed tool by that name.',
    failed: 'Crew Cubed could not reach the workspace. Try again in a minute.',
} as const

export type ChiefCode = keyof typeof CHIEF_TEXTS | 'refused'

export class ChiefRefusal extends Error {
    constructor(
        readonly code: ChiefCode,
        message: string = code === 'refused' ? CHIEF_TEXTS.failed : CHIEF_TEXTS[code],
    ) {
        super(message)
    }
}

// Any failure as Chief reads it. A refusal of the shared Dept. logic keeps its own words.
export function refusalOf(err: unknown): ChiefRefusal {
    if (err instanceof ChiefRefusal) return err
    if (err instanceof HubBusy) return new ChiefRefusal('busy')
    if (err instanceof StoreDown) return new ChiefRefusal('storeDown')
    if (err instanceof ServiceError) {
        if (err.code === 'notOurWorkspace') return new ChiefRefusal('notActive')
        if (err.code === 'hubUnavailable') return new ChiefRefusal('failed')
        return new ChiefRefusal('refused', err.message)
    }
    if (err instanceof HubNotFound) return new ChiefRefusal('refused', 'That Dept. or Crew Member no longer exists.')
    return new ChiefRefusal('failed')
}

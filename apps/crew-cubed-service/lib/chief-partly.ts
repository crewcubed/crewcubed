import { ChiefRefusal } from './chief-errors.js'
import { HubBusy, HubFailed, HubNotFound } from './hub.js'

// A change of several writes that stopped on the way. Its text says what was made; `unclear` when one write got no answer.
export class PartlyMade extends Error {
    constructor(
        text: string,
        readonly unclear: boolean,
    ) {
        super(text)
        this.name = 'PartlyMade'
    }
}

// The hub said no to the write itself: nothing was made. Every other failure after it was sent leaves it open.
export const clearlyRefused = (err: unknown) => err instanceof ChiefRefusal || err instanceof HubNotFound || err instanceof HubBusy || (err instanceof HubFailed && err.status < 500)

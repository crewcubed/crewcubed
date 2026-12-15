// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's pins, kept in step with the person's saved pins in the Crew Cubed service
// (docs/crew-cubed/conversation-order.md, step 3). The phone keeps its own file of pins
// (usePinnedAgents.ts) as the list it draws; this engine reads and saves the service's list around it.
import { applyPinChange, cleanPins, NEVER_PINNED, PINS_MAX, type PinChange, type PinList } from '@rerun/contracts'

export type SyncAnswer = { status: 'ok'; list: PinList } | { status: 'changed' } | { status: 'failed' }

// merged: this phone's own pins were added to the saved list once. unsaved: changes made on this phone
// that the service has not taken yet, replayed in order on top of the saved list at the next read.
export type SyncMarks = { merged: boolean; unsaved: PinChange[] }

export type SyncIo = {
    get: () => Promise<SyncAnswer>
    put: (list: PinList) => Promise<SyncAnswer>
    local: () => readonly string[]
    setLocal: (ids: string[]) => void
    marks: () => SyncMarks
    setMarks: (marks: SyncMarks) => void
}

const TRIES = 3
const UNSAVED_MAX = 200
const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id, index) => id === b[index])
const neverKept = (id: string) => (NEVER_PINNED as readonly string[]).includes(id)

// The pins the service never keeps (the Chief of Staff) stay where this phone had them.
export function withLocalOnly(saved: readonly string[], local: readonly string[]): string[] {
    const result = [...saved]
    local.forEach((id, index) => {
        if (neverKept(id) && !result.includes(id)) result.splice(Math.min(index, result.length), 0, id)
    })
    return result
}

// The first time: the saved pins first, then this phone's own pins the saved list does not have yet.
export const firstMerge = (saved: readonly string[], local: readonly string[]): string[] => cleanPins([...saved, ...local]).slice(0, PINS_MAX)

export class PinsSync {
    private saved: PinList | null = null
    private queue: Promise<void> = Promise.resolve()
    // Changes asked for but not yet through the queue: a read that lands meanwhile shows them on top.
    private inFlight: PinChange[] = []

    constructor(private readonly io: SyncIo) {}

    // Read the saved list, put this phone's unsaved changes (or, the first time, its own pins) on top,
    // save that when it differs, and make this phone's list match.
    sync(): Promise<void> {
        return this.run(async () => {
            const answer = await this.io.get()
            if (answer.status !== 'ok') return
            let list = answer.list
            const marks = this.io.marks()
            const wanted = marks.unsaved.reduce(applyPinChange, marks.merged ? list.pins : firstMerge(list.pins, this.io.local()))
            if (!sameList(wanted, list.pins)) {
                const saved = await this.io.put({ pins: wanted, version: list.version })
                if (saved.status !== 'ok') return
                list = saved.list
            }
            this.saved = list
            this.io.setMarks({ merged: true, unsaved: [] })
            this.io.setLocal(withLocalOnly(this.inFlight.reduce(applyPinChange, list.pins), this.io.local()))
        })
    }

    // Called after the phone's own list already shows the change.
    change(change: PinChange): Promise<void> {
        this.inFlight.push(change)
        return this.run(async () => {
            try {
                if (!(await this.save(change))) this.keepUnsaved(change)
            } finally {
                this.inFlight = this.inFlight.filter(entry => entry !== change)
            }
        })
    }

    private async save(change: PinChange): Promise<boolean> {
        if (!this.saved || !this.io.marks().merged) return false
        for (let attempt = 0; attempt < TRIES; attempt++) {
            const base = this.saved
            const pins = applyPinChange(base.pins, change)
            if (sameList(pins, base.pins)) return true
            const answer = await this.io.put({ pins, version: base.version })
            if (answer.status === 'ok') {
                this.saved = answer.list
                return true
            }
            if (answer.status === 'failed') return false
            const fresh = await this.io.get()
            if (fresh.status !== 'ok') return false
            this.saved = fresh.list
        }
        return false
    }

    private keepUnsaved(change: PinChange) {
        const marks = this.io.marks()
        this.io.setMarks({ ...marks, unsaved: [...marks.unsaved, change].slice(-UNSAVED_MAX) })
    }

    private run(step: () => Promise<void>): Promise<void> {
        this.queue = this.queue.then(step, step).catch(() => {})
        return this.queue
    }
}

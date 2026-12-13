// [CREW-CUBED] Chief, the lead coworker the install puts in every workspace, is the first pinned tile of the
// Home on every phone: it cannot be unpinned or moved, and the person's own pins follow it. The web keeps
// Rerun's order (Chief's Box first); only the phone is Crew Cubed's own code.
const CHIEF_NAME = 'chief'

type Pins = { pinned: string[]; pin: (id: string) => unknown; unpin: (id: string) => unknown; reorder: (ids: string[]) => unknown }

export function chiefIdOf(coworkers: readonly { id: string; name: string }[]): string | null {
    return coworkers.find(coworker => coworker.name.trim().toLowerCase() === CHIEF_NAME)?.id ?? null
}

export function chiefFirst(ids: readonly string[], chiefId: string | null): string[] {
    return chiefId ? [chiefId, ...ids.filter(id => id !== chiefId)] : [...ids]
}

export function withChiefPinned<P extends Pins>(pins: P, chiefId: string | null): P {
    if (!chiefId) return pins
    const others = (ids: readonly string[]) => ids.filter(id => id !== chiefId)
    return {
        ...pins,
        pinned: chiefFirst(pins.pinned, chiefId),
        pin: (id: string) => (id === chiefId ? undefined : pins.pin(id)),
        unpin: (id: string) => (id === chiefId ? undefined : pins.unpin(id)),
        reorder: (ids: string[]) => pins.reorder(others(ids)),
    }
}

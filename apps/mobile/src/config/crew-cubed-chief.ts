// [CREW-CUBED] Chief is the first pinned tile of the Home on every phone: it cannot be unpinned or moved,
// and the person's own pins follow it. Finding Chief is shared with the desktop app (@rerun/contracts).
import { chiefFirst } from '@rerun/contracts'

export { chiefIdOf } from '@rerun/contracts'

type Pins = { pinned: string[]; pin: (id: string) => unknown; unpin: (id: string) => unknown; reorder: (ids: string[]) => unknown }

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

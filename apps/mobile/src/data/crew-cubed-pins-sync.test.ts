import type { PinList } from '@rerun/contracts'

import { firstMerge, PinsSync, withLocalOnly, type SyncAnswer, type SyncMarks } from './crew-cubed-pins-sync'

// A service that keeps one list with a version, as /v1/pins does, and can be taken offline.
function world(saved: string[], local: string[], marks: SyncMarks = { merged: false, unsaved: [] }) {
    const state = { saved: { pins: saved, version: 0 } as PinList, local, marks, offline: false, puts: 0, gate: null as Promise<void> | null }
    const answer = (list: PinList): SyncAnswer => ({ status: 'ok', list })
    const sync = new PinsSync({
        get: async () => {
            const read = state.saved
            if (state.gate) await state.gate
            return state.offline ? { status: 'failed' } : answer(read)
        },
        put: async list => {
            if (state.offline) return { status: 'failed' }
            if (list.version !== state.saved.version) return { status: 'changed' }
            state.puts++
            state.saved = { pins: list.pins, version: list.version + 1 }
            return answer(state.saved)
        },
        local: () => state.local,
        setLocal: ids => {
            state.local = ids
        },
        marks: () => state.marks,
        setMarks: next => {
            state.marks = next
        },
    })
    const otherDeviceSaves = (pins: string[]) => {
        state.saved = { pins, version: state.saved.version + 1 }
    }
    return { state, sync, otherDeviceSaves }
}

describe('phone pins saved to the person', () => {
    it('adds the phone’s own pins after the saved ones, once', async () => {
        const { state, sync } = world(['a', 'b'], ['c', 'a'])
        await sync.sync()
        expect(state.saved.pins).toEqual(['a', 'b', 'c'])
        expect(state.local).toEqual(['a', 'b', 'c'])
        expect(state.marks).toEqual({ merged: true, unsaved: [] })
        state.local = ['z']
        await sync.sync()
        expect(state.local).toEqual(['a', 'b', 'c'])
    })

    it('keeps the Chief of Staff pinned on the phone only, where it was', async () => {
        const { state, sync } = world(['a'], ['foreman', 'b'])
        await sync.sync()
        expect(state.saved.pins).toEqual(['a', 'b'])
        expect(state.local).toEqual(['foreman', 'a', 'b'])
        expect(withLocalOnly(['a'], ['x', 'y', 'foreman'])).toEqual(['a', 'foreman'])
        expect(firstMerge(['a'], ['chief-of-staff', 'a', 'b'])).toEqual(['a', 'b'])
    })

    it('applies a change on top of what another device saved in between', async () => {
        const { state, sync, otherDeviceSaves } = world(['a'], ['a'])
        await sync.sync()
        otherDeviceSaves(['a', 'd'])
        await sync.change({ kind: 'pin', id: 'b' })
        expect(state.saved.pins).toEqual(['a', 'd', 'b'])
    })

    it('replays a change made offline on top of the saved list, keeping pins this phone does not know', async () => {
        const { state, sync, otherDeviceSaves } = world(['a', 'b'], ['a', 'b'])
        await sync.sync()
        state.offline = true
        state.local = ['b', 'a']
        await sync.change({ kind: 'order', ids: ['b', 'a'] })
        expect(state.marks.unsaved).toEqual([{ kind: 'order', ids: ['b', 'a'] }])
        otherDeviceSaves(['a', 'b', 'd'])
        state.offline = false
        await sync.sync()
        expect(state.saved.pins).toEqual(['b', 'a', 'd'])
        expect(state.local).toEqual(['b', 'a', 'd'])
        expect(state.marks.unsaved).toEqual([])
    })

    it('keeps changes made before the first read, an unpin included', async () => {
        const { state, sync } = world(['a', 'x'], ['a', 'b'])
        await sync.change({ kind: 'pin', id: 'b' })
        await sync.change({ kind: 'unpin', id: 'x' })
        state.offline = true
        await sync.sync()
        expect(state.local).toEqual(['a', 'b'])
        state.offline = false
        await sync.sync()
        expect(state.saved.pins).toEqual(['a', 'b'])
    })

    it('does not undo a change made while a read is on its way', async () => {
        const { state, sync } = world(['a'], ['a'], { merged: true, unsaved: [] })
        let open = () => {}
        state.gate = new Promise(resolve => (open = resolve))
        const reading = sync.sync()
        state.local = ['a', 'b']
        const pinning = sync.change({ kind: 'pin', id: 'b' })
        await Promise.resolve()
        state.gate = null
        open()
        await reading
        expect(state.local).toEqual(['a', 'b'])
        await pinning
        expect(state.saved.pins).toEqual(['a', 'b'])
    })

    it('sends nothing for a change the service never keeps', async () => {
        const { state, sync } = world(['a'], ['a'])
        await sync.sync()
        await sync.change({ kind: 'pin', id: 'foreman' })
        expect(state.puts).toBe(0)
    })

    it('does not save when nothing differs', async () => {
        const { state, sync } = world(['a'], ['a'], { merged: true, unsaved: [] })
        await sync.sync()
        expect(state.puts).toBe(0)
    })
})

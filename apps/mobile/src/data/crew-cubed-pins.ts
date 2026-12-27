// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Pins that follow the person (docs/crew-cubed/conversation-order.md, step 3): wraps the phone's own pins
// (usePinnedAgents) so each change is also saved to the Crew Cubed service, and the saved list is read
// when Home opens and each time the app comes back to the front.
import { pinListSchema, type PinChange, type PinList } from '@rerun/contracts'
import { Directory, File, Paths } from 'expo-file-system'
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

import { useAuth } from '@/auth/AuthProvider'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'

import { callService, ServiceCallError, type ServiceCaller } from './crew-cubed-service'
import { PinsSync, type SyncAnswer, type SyncMarks } from './crew-cubed-pins-sync'

type Pins = { pinned: string[]; pin: (id: string) => unknown; unpin: (id: string) => unknown; reorder: (ids: string[]) => unknown }

const marksFolder = () => new Directory(Paths.document, 'crew-cubed-pins')
const marksFile = (key: string) => new File(marksFolder(), `${key}.json`)

function readMarks(key: string): SyncMarks {
    try {
        const file = marksFile(key)
        if (file.exists) {
            const parsed = JSON.parse(file.textSync()) as { merged?: unknown; unsaved?: unknown }
            const unsaved = Array.isArray(parsed.unsaved) ? parsed.unsaved.filter(isPinChange) : []
            return { merged: parsed.merged === true, unsaved }
        }
    } catch {}
    return { merged: false, unsaved: [] }
}

function isPinChange(value: unknown): value is PinChange {
    if (!value || typeof value !== 'object') return false
    const change = value as { kind?: unknown; id?: unknown; ids?: unknown }
    if (change.kind === 'pin' || change.kind === 'unpin') return typeof change.id === 'string'
    return change.kind === 'order' && Array.isArray(change.ids) && change.ids.every(id => typeof id === 'string')
}

function writeMarks(key: string, marks: SyncMarks) {
    try {
        marksFolder().create({ intermediates: true, idempotent: true })
        marksFile(key).write(JSON.stringify(marks))
    } catch {}
}

async function answerOf(call: Promise<PinList>): Promise<SyncAnswer> {
    try {
        return { status: 'ok', list: await call }
    } catch (error) {
        return error instanceof ServiceCallError && error.code === 'pinsChanged' ? { status: 'changed' } : { status: 'failed' }
    }
}

// One engine per person and workspace for the whole app run (the service keeps pins per person); it reads
// the screen's current pins and sign-in from here.
const engines = new Map<string, PinsSync>()
const live = new Map<string, { pins: Pins; caller: ServiceCaller | null; chiefId: string | null }>()

function engineFor(origin: string, key: string): PinsSync {
    const found = engines.get(key)
    if (found) return found
    const ask = (call: (who: ServiceCaller) => Promise<PinList>): Promise<SyncAnswer> => {
        const who = live.get(key)?.caller
        return who ? answerOf(call(who)) : Promise.resolve({ status: 'failed' })
    }
    const engine = new PinsSync({
        get: () => ask(who => callService(origin, who, '/v1/pins', pinListSchema)),
        put: list => ask(who => callService(origin, who, '/v1/pins', pinListSchema, { method: 'PUT', body: list })),
        local: () => {
            const now = live.get(key)
            return (now?.pins.pinned ?? []).filter(id => id !== now?.chiefId)
        },
        setLocal: ids => live.get(key)?.pins.reorder(ids),
        marks: () => readMarks(key),
        setMarks: marks => writeMarks(key, marks),
    })
    engines.set(key, engine)
    return engine
}

// The first open on a phone knows no pins yet: Home keeps its loading rows until the saved list has been
// asked for, so Chief is not drawn alone first. Not longer than this, and never again once it was read.
const FIRST_PINS_MS = 2_500
const answered = new Set<string>()
const waiting = new Set<() => void>()

function settle(key: string) {
    if (answered.has(key)) return
    answered.add(key)
    for (const listener of waiting) listener()
}

const listen = (listener: () => void) => {
    waiting.add(listener)
    return () => {
        waiting.delete(listener)
    }
}

function useKey(): string | null {
    const { session, me } = useAuth()
    const userId = session?.user.id
    return me && userId ? `${me.workspace.id}-${userId}` : null
}

export function useBoardWithPins<B extends { state: string; reload: () => void }>(board: B): B | { state: 'loading'; reload: () => void } {
    const key = useKey()
    const waits = useSyncExternalStore(
        listen,
        useCallback(() => {
            if (!SERVICE_ORIGIN || !key || answered.has(key)) return false
            if (!readMarks(key).merged) return true
            answered.add(key)
            return false
        }, [key])
    )
    useEffect(() => {
        if (!waits || !key) return
        const timer = setTimeout(() => settle(key), FIRST_PINS_MS)
        return () => clearTimeout(timer)
    }, [waits, key])
    return waits && board.state === 'ready' ? { state: 'loading', reload: board.reload } : board
}

// Chief is never saved as a pin: Home puts Chief first on its own (withChiefPinned).
export function useServicePins<P extends Pins>(pins: P, chiefId: string | null): P {
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const key = useKey()
    if (key && workspaceId !== undefined) live.set(key, { pins, chiefId, caller: accessToken ? { accessToken, workspaceId } : null })
    const engine = useMemo(() => (SERVICE_ORIGIN && key ? engineFor(SERVICE_ORIGIN, key) : null), [key])
    const signedIn = Boolean(accessToken)

    useEffect(() => {
        if (!engine || !signedIn || !key) return
        void engine.sync().then(() => settle(key))
        const subscription = AppState.addEventListener('change', state => state === 'active' && void engine.sync())
        return () => subscription.remove()
    }, [engine, signedIn, key])

    return useMemo(() => {
        if (!engine) return pins
        const changed = (change: PinChange) => void engine.change(change)
        return {
            ...pins,
            pin: (id: string) => {
                pins.pin(id)
                changed({ kind: 'pin', id })
            },
            unpin: (id: string) => {
                pins.unpin(id)
                changed({ kind: 'unpin', id })
            },
            reorder: (ids: string[]) => {
                pins.reorder(ids)
                changed({ kind: 'order', ids })
            },
        }
    }, [pins, engine])
}

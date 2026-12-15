// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ in motion on the phone (docs/crew-cubed/crew-hq.md, "Phone stage"), as the desktop's
// HQ/Stage.tsx: asks the shared director what happens next, plays its plans through the Reanimated
// driver, and holds the one timer until the director wants to be asked again. Hidden (the app in the
// background, Home covered): nothing runs and everyone is back at their desk. The cap is the phone's.

import { HQ_CAP, HQ_DESK_FOLDER_MS, hqDirectorStart, hqNewHires, HqPlayer, hqRoute, hqStep, type HqHandoff, type HqHireState, type HqPlane, type HqProp, type HqRect, type HqStatus } from '@rerun/contracts'
import { useEffect, useLayoutEffect, useState } from 'react'

import type { HqCast } from './cast'
import { clockNow, hourOverride } from './clock'
import { phoneDriver } from './driver'

export type HqStageInput = {
    plane: HqPlane
    planeKey: string
    statuses: ReadonlyMap<string, HqStatus>
    healthy: boolean
    handoffs: readonly HqHandoff[]
    // The board read the statuses came from, for new hires: a good read is a healthy one with a new id.
    read: { workspaceId: string; id: number } | null
    hidden: boolean
    reducedMotion: boolean
    // Home's pinned faces: the guests' third rank in Chief's Office.
    pinned: readonly string[]
}

export type HqStageView = { folders: ReadonlyMap<string, number>; deskItems: ReadonlyMap<string, HqProp> }

type Setter<T> = (update: (current: ReadonlyMap<string, T>) => ReadonlyMap<string, T>) => void

export function useHqStage(input: HqStageInput, cast: HqCast, view: () => HqRect | null): HqStageView & { ask: () => void } {
    const [live] = useState(() => new Map([['input', input]]))
    useLayoutEffect(() => {
        live.set('input', input)
    })
    const [folders, setFolders] = useState<ReadonlyMap<string, number>>(new Map())
    const [deskItems, setDeskItems] = useState<ReadonlyMap<string, HqProp>>(new Map())
    const [{ ask, pause, noteRead }] = useState(() => hqEngine(() => live.get('input') ?? input, cast, view, setFolders, setDeskItems))

    useEffect(() => noteRead(), [input.read?.id, input.read?.workspaceId, input.healthy, noteRead])

    useEffect(() => {
        if (input.hidden) pause()
        else ask()
    }, [input.hidden, input.reducedMotion, input.healthy, input.planeKey, input.statuses, input.handoffs, ask, pause])

    useEffect(() => () => pause(), [pause])

    return { folders, deskItems, ask }
}

export type HqEngine = ReturnType<typeof hqEngine>

export function hqEngine(read: () => HqStageInput, cast: HqCast, view: () => HqRect | null, setFolders: Setter<number>, setDeskItems: Setter<HqProp>) {
    let state = hqDirectorStart()
    let timer: ReturnType<typeof setTimeout> | null = null
    let folderTimer: ReturnType<typeof setTimeout> | null = null
    let done: string[] = []
    let asking = false
    let again = false
    let paused = true
    let wasPaused = true
    let seed = 0
    let hireState: HqHireState | null = null
    let hireRead: { workspaceId: string; id: number } | null = null
    let hires: string[] = []

    const sweepFolders = () => {
        const now = Date.now()
        setFolders(current => {
            const kept = new Map([...current].filter(([, until]) => until > now))
            if (folderTimer !== null) clearTimeout(folderTimer)
            folderTimer = kept.size > 0 ? setTimeout(sweepFolders, Math.min(...kept.values()) - now) : null
            return kept
        })
    }
    const showFolder = (memberId: string) => {
        setFolders(current => new Map(current).set(memberId, Date.now() + HQ_DESK_FOLDER_MS))
        if (folderTimer === null) folderTimer = setTimeout(sweepFolders, HQ_DESK_FOLDER_MS)
    }
    const showDeskItem = (memberId: string, prop: HqProp | null) =>
        setDeskItems(current => {
            if (!prop && !current.has(memberId)) return current
            const next = new Map(current)
            if (prop) next.set(memberId, prop)
            else next.delete(memberId)
            return next
        })

    const driver = phoneDriver({ cast, view, onFolder: showFolder, onDeskItem: showDeskItem })
    const player = new HqPlayer(
        driver,
        (from, to) => hqRoute(read().plane, from, to),
        planId => {
            done.push(planId)
            if (!paused) queueMicrotask(ask)
        }
    )

    // A baseline again after the view was hidden, an unhealthy read or a workspace switch.
    function noteRead() {
        const { read: board, healthy, hidden, statuses, plane } = read()
        if (!board || !healthy || hidden) {
            hireState = null
            hireRead = null
            return
        }
        if (hireRead?.id === board.id && hireRead.workspaceId === board.workspaceId) return
        if (hireRead && hireRead.workspaceId !== board.workspaceId) hireState = null
        hireRead = board
        const ids = [...statuses.keys()].filter(id => id !== plane.chief?.id)
        const out = hqNewHires(hireState, ids, Date.now())
        hireState = out.state
        if (out.walkIns.length > 0) {
            hires.push(...out.walkIns)
            ask()
        }
    }

    function ask() {
        if (asking) {
            again = true
            return
        }
        const now = read()
        if (now.hidden) return
        asking = true
        paused = false
        if (timer !== null) clearTimeout(timer)
        timer = null
        const finished = done
        done = []
        const out = hqStep(state, {
            plane: now.plane,
            planeKey: now.planeKey,
            statuses: Object.fromEntries(now.statuses),
            healthy: now.healthy,
            handoffs: now.handoffs,
            hires: hires.splice(0),
            done: finished,
            view: view(),
            now: Date.now(),
            seed: (seed += 1) ^ Date.now(),
            cap: HQ_CAP.phone,
            ambient: true,
            reducedMotion: now.reducedMotion,
            shown: wasPaused,
            pinned: now.pinned,
            hour: clockNow(hourOverride()).getHours(),
        })
        wasPaused = false
        state = out.state
        for (const each of out.cancel) player.cancel(each.id, each.walkBack)
        if (out.plan) player.play(out.plan)
        if (!now.reducedMotion) driver.pulse(out.pulses)
        out.folders.forEach(showFolder)
        if (out.wait !== null) timer = setTimeout(ask, out.wait)
        asking = false
        if (again) {
            again = false
            queueMicrotask(ask)
        }
    }

    function pause() {
        paused = true
        wasPaused = true
        if (timer !== null) clearTimeout(timer)
        timer = null
        if (folderTimer !== null) clearTimeout(folderTimer)
        folderTimer = null
        player.cancelAll()
        driver.clear()
        done = []
        state = { ...state, playing: [], pulses: {} }
        setFolders(() => new Map())
        setDeskItems(() => new Map())
        hireState = null
        hireRead = null
        hires = []
    }

    return {
        ask,
        pause,
        noteRead,
        movers: () => state.playing.reduce((sum, each) => sum + each.movers, 0),
        playing: () => state.playing.map(each => each.sceneId),
        paused: () => paused,
        timer: () => timer !== null,
        running: () => driver.running(),
    }
}

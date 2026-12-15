// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ in motion (docs/crew-cubed/crew-hq.md, "Desktop stage"): asks the shared director what happens
// next, plays its plans through the web driver, and holds the one timer until the director wants to be
// asked again. Hidden: nothing runs, everyone back at their desk. Behind another window: statuses stay
// live and scenes in flight finish, no new ambient scene.

import { useEffect, useRef, useState, type RefObject } from 'react'
import { HQ_CAP, HQ_DESK_FOLDER_MS, hqDeskOf, hqDirectorStart, hqNewHires, HqPlayer, hqRoute, hqStep, type HqHandoff, type HqHireState, type HqPlane, type HqProp, type HqSceneId, type HqStatus } from '@rerun/contracts'
import { clockNow, hourOverride } from './clock'
import { hqDemo, hqStill } from './debug'
import { webDriver } from './driver'
import { DeskFolder, DeskItem, Extras, PropSprites } from './Props'
import { visibleRect } from './visible'

type Props = {
    plane: HqPlane
    planeKey: string
    statuses: ReadonlyMap<string, HqStatus>
    healthy: boolean
    handoffs: readonly HqHandoff[]
    // The roster read the statuses came from, for new hires: a good read is a healthy one with a new fetchedAt.
    read: { workspaceId: string; fetchedAt: string } | null
    hidden: boolean
    behind: boolean
    onBattery: boolean
    reducedMotion: boolean
    scroller: RefObject<HTMLDivElement | null>
    planeElement: RefObject<HTMLDivElement | null>
}

// A scene asked for by `crewHqDebug.play` waits this long for its cast to be free: long enough for
// Chief to walk back from the scene the director ends for it (3 s was not, so a forced Chief's scene
// was dropped whenever he was roaming).
const FORCE_MS = 30_000

type Live = Omit<Props, 'scroller' | 'planeElement'>

export function Stage(props: Props) {
    const { plane, scroller, planeElement } = props
    const live = useRef<Live>(props)
    live.current = props
    const [folders, setFolders] = useState<ReadonlyMap<string, number>>(new Map())
    const [deskItems, setDeskItems] = useState<ReadonlyMap<string, HqProp>>(new Map())

    const engine = useRef<ReturnType<typeof makeEngine> | null>(null)
    if (!engine.current) engine.current = makeEngine(live, scroller, planeElement, setFolders, setDeskItems)
    const { ask, pause, noteRead } = engine.current

    useEffect(() => noteRead(), [props.read?.fetchedAt, props.read?.workspaceId, props.healthy, noteRead])

    useEffect(() => {
        if (props.hidden) pause()
        else ask()
    }, [props.hidden, props.behind, props.onBattery, props.reducedMotion, props.healthy, props.planeKey, props.statuses, props.handoffs, ask, pause])

    useEffect(() => {
        const element = scroller.current
        if (!element) return
        const settled = () => {
            if (!live.current.hidden) ask()
        }
        element.addEventListener('scrollend', settled)
        return () => element.removeEventListener('scrollend', settled)
    }, [scroller, ask])

    useEffect(() => () => pause(), [pause])

    return (
        <>
            <PropSprites />
            <Extras />
            {[...folders.keys()].map((memberId) => {
                const desk = hqDeskOf(plane, memberId)
                return desk ? (
                    <div key={memberId} className="hq-folder-spot" style={{ left: desk.seat.x + 6, top: desk.seat.y - 46 }}>
                        <DeskFolder />
                    </div>
                ) : null
            })}
            {[...deskItems].map(([memberId, prop]) => {
                const desk = hqDeskOf(plane, memberId)
                return desk ? (
                    <div key={memberId} className="hq-desk-item-spot" style={{ left: desk.seat.x - 22, top: desk.seat.y - 44 }}>
                        <DeskItem prop={prop} />
                    </div>
                ) : null
            })}
        </>
    )
}

type Setter<T> = (update: (current: ReadonlyMap<string, T>) => ReadonlyMap<string, T>) => void

function makeEngine(live: RefObject<Live>, scroller: RefObject<HTMLDivElement | null>, planeElement: RefObject<HTMLDivElement | null>, setFolders: Setter<number>, setDeskItems: Setter<HqProp>) {
    let state = hqDirectorStart()
    let timer: number | null = null
    let folderTimer: number | null = null
    let done: string[] = []
    let asking = false
    let again = false
    let paused = true
    let wasPaused = true
    let forced: { sceneId: HqSceneId; until: number } | null = null
    let seed = 0
    let hireState: HqHireState | null = null
    let hireRead: { workspaceId: string; fetchedAt: string } | null = null
    let hires: string[] = []

    const view = () => visibleRect(scroller.current, planeElement.current)
    const sweepFolders = () => {
        const now = Date.now()
        setFolders((current) => {
            const kept = new Map([...current].filter(([, until]) => until > now))
            if (folderTimer !== null) window.clearTimeout(folderTimer)
            folderTimer = kept.size > 0 ? window.setTimeout(sweepFolders, Math.min(...kept.values()) - now) : null
            return kept
        })
    }
    const showFolder = (memberId: string) => {
        setFolders((current) => new Map(current).set(memberId, Date.now() + HQ_DESK_FOLDER_MS))
        if (folderTimer === null) folderTimer = window.setTimeout(sweepFolders, HQ_DESK_FOLDER_MS)
    }

    const showDeskItem = (memberId: string, prop: HqProp | null) =>
        setDeskItems((current) => {
            if (!prop && !current.has(memberId)) return current
            const next = new Map(current)
            if (prop) next.set(memberId, prop)
            else next.delete(memberId)
            return next
        })

    // A baseline again after the view was hidden, an unhealthy read or a workspace switch.
    function noteRead() {
        const { read, healthy, hidden, statuses, plane } = live.current
        if (!read || !healthy || hidden) {
            hireState = null
            hireRead = null
            return
        }
        if (hireRead?.fetchedAt === read.fetchedAt && hireRead.workspaceId === read.workspaceId) return
        if (hireRead && hireRead.workspaceId !== read.workspaceId) hireState = null
        hireRead = read
        const ids = [...statuses.keys()].filter((id) => id !== plane.chief?.id)
        const out = hqNewHires(hireState, ids, Date.now())
        hireState = out.state
        if (out.walkIns.length > 0) {
            hires.push(...out.walkIns)
            ask()
        }
    }

    const driver = webDriver(() => planeElement.current, view, showFolder, showDeskItem)
    const player = new HqPlayer(driver, (from, to) => hqRoute(live.current.plane, from, to), (planId) => {
        done.push(planId)
        if (!paused) queueMicrotask(ask)
    })

    function ask() {
        if (asking) {
            again = true
            return
        }
        const now = live.current
        if (now.hidden) return
        asking = true
        paused = false
        if (timer !== null) window.clearTimeout(timer)
        timer = null
        if (forced && forced.until < Date.now()) forced = null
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
            cap: now.onBattery ? HQ_CAP.battery : HQ_CAP.desktop,
            ambient: !now.behind,
            reducedMotion: now.reducedMotion || hqStill(),
            shown: wasPaused,
            force: forced?.sceneId ?? null,
            demo: hqDemo(),
            hour: clockNow(hourOverride(location.search)).getHours(),
        })
        wasPaused = false
        state = out.state
        for (const each of out.cancel) player.cancel(each.id, each.walkBack)
        if (out.plan) {
            if (out.plan.sceneId === forced?.sceneId) forced = null
            player.play(out.plan)
        }
        driver.pulse(out.pulses)
        out.folders.forEach(showFolder)
        if (out.wait !== null) timer = window.setTimeout(ask, out.wait)
        asking = false
        if (again) {
            again = false
            queueMicrotask(ask)
        }
    }

    function pause() {
        paused = true
        wasPaused = true
        forced = null
        if (timer !== null) window.clearTimeout(timer)
        timer = null
        if (folderTimer !== null) window.clearTimeout(folderTimer)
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

    window.crewHqDebug = {
        movers: () => state.playing.reduce((sum, each) => sum + each.movers, 0),
        effects: () => driver.effects(),
        skipped: () => player.skipped,
        paused: () => paused,
        timer: () => timer !== null,
        reducedMotion: () => live.current.reducedMotion,
        animations: () => document.getAnimations().length,
        playing: () => state.playing.map((each) => each.sceneId),
        play(sceneId) {
            forced = { sceneId, until: Date.now() + FORCE_MS }
            ask()
        },
    }

    return { ask, pause, noteRead }
}

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ, still (docs/crew-cubed/crew-hq.md, step 2): the sky, the roof sign, the floors, the elevator
// shaft and every Crew Member at their desk in the pose of their status, on one plane that scrolls both
// ways. The plane is recomputed only when Depts. or membership change; a status change redraws only the
// characters it touches.

import { useEffect, useMemo, useRef, useState } from 'react'
import { hqFloors, hqWingStations, hqWingWalls, HQ_CORPORATE_MAP, type HqFloor, type HqHandoff, type HqInput, type HqPlane, type HqRoom, type HqStatus } from '@rerun/contracts'
import { fill, type BlocksStrings } from '../../../../shared/crew-blocks/strings'
import type { Snapshot } from '../../../../shared/crew-blocks/types'
import { hqFacesFrom, hqInputFrom } from './adapt'
import { useCustomCubes } from '../../crew-cube/useCustomCubes'
import { useLibraryCubes } from './libraryCubes'
import { DEPT_WALLS, MANSION_ROOM_ART, STATION_ART, ROOM_ART, WING_WALLS } from './art'
import { Floor, type RoomView } from './Floor'
import type { HqList } from './list'
import { NeedYouChip } from './NeedYouChip'
import { Overlay, type Seated } from './Overlay'
import { Sky, useSkyPhase } from './Sky'
import { Stage } from './Stage'
import { deptWalls } from './walls'
import { HatContext, hatFor, seasonOverride } from './season'
import './hq.css'
import './rig.css'

type Props = {
    snapshot: Snapshot | null
    list: HqList
    strings: BlocksStrings
    chiefPicture: string
    hidden: boolean
    behind: boolean
    // [CREW-CUBED] Seasonal themes: the customer's choice, from the web app's switch.
    seasonal: boolean
    onBattery: boolean
    handoffs: readonly HqHandoff[]
    reducedMotion: boolean
    onAgent(id: string): void
    onDept(deptId: string): void
}

function structureOf(input: HqInput): string {
    return JSON.stringify([input.workspaceName, !!input.chiefOfStaff, input.depts.map((dept) => [dept.id, dept.name, dept.createdAt]), input.members.map((member) => [member.id, member.name, member.deptId, member.order])])
}

function counted(strings: BlocksStrings, label: string, statuses: readonly HqStatus[]): string {
    const crew = fill(statuses.length === 1 ? strings.crewCountOne : strings.crewCount, { n: statuses.length })
    const waiting = statuses.filter((status) => status === 'waiting').length
    return [label, crew, waiting > 0 ? fill(waiting === 1 ? strings.needYouChipOne : strings.needYouChip, { n: waiting }) : null].filter(Boolean).join(', ')
}

function floorLabels(floors: readonly HqFloor[], strings: BlocksStrings): string[] {
    const deptFloors = floors.filter((floor) => floor.kind === 'depts').length
    let seen = 0
    return floors.map((floor) => {
        if (floor.kind === 'family') return strings.familyFloor
        if (floor.kind === 'chiefs-office') return strings.chiefsOffice
        if (floor.kind === 'executive') return strings.executiveSuite
        if (floor.kind === 'lobby') return strings.lobby
        seen += 1
        return fill(strings.hqFloor, { n: deptFloors - seen + 1 })
    })
}

function usePlane(input: HqInput): { key: string; plane: HqPlane } {
    const cache = useRef<{ key: string; plane: HqPlane } | null>(null)
    const key = structureOf(input)
    if (cache.current?.key !== key) cache.current = { key, plane: hqFloors(input) }
    return cache.current
}

export function Building({ snapshot, list, strings, chiefPicture, hidden, behind, seasonal, onBattery, handoffs, reducedMotion, onAgent, onDept }: Props) {
    const input = useMemo(() => hqInputFrom(snapshot), [snapshot])
    const { key: planeKey, plane } = usePlane(input)
    const scroller = useRef<HTMLDivElement>(null)
    const planeElement = useRef<HTMLDivElement>(null)
    const libraryCubes = useLibraryCubes(snapshot?.agents)
    const customCubes = useCustomCubes(snapshot?.agents)
    const faces = useMemo(() => hqFacesFrom(snapshot, chiefPicture, libraryCubes, customCubes), [snapshot, chiefPicture, libraryCubes, customCubes])
    const phase = useSkyPhase(hidden)
    const walls = useMemo(() => deptWalls(plane), [plane])
    // [CREW-CUBED] Home Base: in the mansion a Wing shows its own wall. The plane is rebuilt when a Wing is renamed.
    const wings = useMemo(() => (input.setId === 'mansion' ? hqWingWalls(plane, input.depts) : null), [plane, input.setId, input.depts])
    // The day changes the hat only at a season's edge: read again at midnight (one timer, none while hidden)
    // and whenever Crew HQ is shown.
    const [day, setDay] = useState(() => new Date().toDateString())
    useEffect(() => {
        if (hidden) return
        setDay(new Date().toDateString())
        const midnight = new Date()
        midnight.setHours(24, 0, 1, 0)
        const timer = setTimeout(() => setDay(new Date().toDateString()), midnight.getTime() - Date.now())
        return () => clearTimeout(timer)
    }, [hidden, day])
    const hat = useMemo(() => hatFor(seasonal, new Date(day), seasonOverride(location.search)), [seasonal, day])

    const statusOf = useMemo(() => {
        const statuses = new Map<string, HqStatus>(input.members.map((member) => [member.id, member.status]))
        if (plane.chief?.isChiefOfStaff && input.chiefOfStaff) statuses.set(plane.chief.id, input.chiefOfStaff.status)
        return statuses
    }, [input, plane.chief])

    const seated = useMemo(() => {
        const byId = new Map<string, Seated>()
        for (const [id, status] of statusOf) {
            const agent = list.agents.get(id)
            const face = faces.get(id)
            if (!agent || !face) continue
            byId.set(id, { id, status, face, label: fill(strings.characterLabel, { name: agent.name, dept: agent.boxLabel, status: strings.look[status] }) })
        }
        return byId
    }, [statusOf, list, faces, strings])

    const stations = useMemo(() => {
        if (input.setId !== 'mansion') return null
        return new Map([...hqWingStations(plane, input.depts)].map(([room, station]) => [room, STATION_ART[station]]))
    }, [plane, input.setId, input.depts])

    const roomView = (room: HqRoom): RoomView => {
        const memberIds = room.desks.flatMap((desk) => (desk.memberId ? [desk.memberId] : []))
        const statuses = memberIds.map((id) => statusOf.get(id) ?? 'idle')
        const lit = statuses.includes('working')
        const wing = wings?.get(room)
        const art = room.kind === 'dept' ? (wing ? WING_WALLS[wing] : DEPT_WALLS[walls.get(room) ?? 0]) : ((wings && MANSION_ROOM_ART[room.kind]) ?? ROOM_ART[room.kind])
        const named = (text: string) => ({ sign: { text, deptId: room.deptId }, groupLabel: counted(strings, text, statuses), memberIds, lit, art })
        if (room.kind === 'dept') return named(list.depts.get(room.deptId ?? '')?.label ?? strings.unnamedBox)
        if (room.kind === 'executive') return named(wings ? (list.depts.get(room.deptId ?? '')?.hubName ?? strings.executiveSuite) : strings.executiveSuite)
        if (room.kind === 'chiefs-desk') return named(strings.chiefsOffice)
        return { sign: null, groupLabel: null, memberIds: [], art, lit: room.kind !== 'lobby' && room.kind !== 'breakroom' && !!plane.chief && statusOf.get(plane.chief.id) === 'working' }
    }

    const labels = floorLabels(plane.floors, strings)
    const waiting = useMemo(() => {
        const drawn = plane.floors.flatMap((floor) => floor.rooms.flatMap((room) => room.desks.flatMap((desk) => (desk.memberId && statusOf.get(desk.memberId) === 'waiting' ? [desk.memberId] : []))))
        return [...drawn, ...plane.undrawn.filter((id) => statusOf.get(id) === 'waiting')]
    }, [plane, statusOf])

    return (
        <HatContext.Provider value={hat}>
        <div className={`hq hq-${phase} ${reducedMotion ? 'is-reduced' : ''} ${input.setId === 'mansion' ? 'is-home' : ''}`}>
            <Sky phase={phase} />
            <div className="hq-scroll" ref={scroller}>
                <div className="hq-plane" ref={planeElement} style={{ width: plane.width, height: plane.height }} data-phase={phase}>
                    <div className="hq-roof" hidden={plane.roofHeight === 0} style={{ height: plane.roofHeight, width: plane.width }}>
                        {plane.roofSign && <p className="hq-roof-sign">{plane.roofSign}</p>}
                    </div>
                    <div className="hq-shaft" style={{ width: plane.elevator.width, top: plane.roofHeight, height: plane.height - plane.roofHeight }} />
                    {plane.floors.map((floor, index) => (
                        <Floor key={`${floor.kind}-${floor.top}`} floor={floor} index={index} label={floor.kind === 'lobby' ? labels[index] : counted(strings, labels[index], floor.rooms.flatMap((room) => room.desks.flatMap((desk) => (desk.memberId ? [statusOf.get(desk.memberId) ?? 'idle'] : []))))} width={plane.width} elevatorWidth={plane.elevator.width} stairsWidth={plane.stairs?.width ?? 0} padding={HQ_CORPORATE_MAP.roomPadding} rooms={floor.rooms.map(roomView)} onDept={onDept} />
                    ))}
                    <Overlay plane={plane} seated={seated} stations={stations} onPick={onAgent}>
                        <Stage plane={plane} planeKey={planeKey} statuses={statusOf} healthy={input.healthy} handoffs={handoffs} read={snapshot ? { workspaceId: snapshot.workspaceId, fetchedAt: snapshot.fetchedAt } : null} hidden={hidden} behind={behind} onBattery={onBattery} reducedMotion={reducedMotion} scroller={scroller} planeElement={planeElement} />
                    </Overlay>
                </div>
            </div>
            <NeedYouChip waiting={waiting} strings={strings} reducedMotion={reducedMotion} onOpen={onAgent} />
        </div>
        </HatContext.Provider>
    )
}

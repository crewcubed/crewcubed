// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ on the phone (docs/crew-cubed/crew-hq.md, "Phone stage"): the same building as the desktop's,
// drawn from the board Home already holds, in one area that scrolls both ways over the sky. A tap on a
// Crew Member opens its chat, on a Dept. sign its actions; the chip finds whoever needs you. No list view
// (Jason, 2026-12-15: Home's Conversation view is the list).

import { HQ_CHIEF_OF_STAFF_ID, HQ_CORPORATE_MAP, HQ_HANDOFF_MAX_AGE_MS, hqFloors, hqWingStations, hqWingWalls, type HqFloor, type HqHandoff, type Box, type HqInput, type HqPlane, type HqRect, type HqRoom } from '@rerun/contracts'
import { router } from 'expo-router'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import { useTranslations } from 'use-intl'

import { setPendingAsk } from '@/chat/pending-ask'
import { LAST_CONVERSATION } from '@/components/chat/conversation-pages'
import { environment } from '@/config/environment'

import type { HomeCoworker } from '@/components/home/board'

import { usePictureNames } from '@/data/crew-cubed-service' // [CREW-CUBED] library pictures that are cubes
import { useCustomCubeCodes } from '@/data/custom-cubes'

import { hqFacesFrom, hqInputFrom, hqStatusesFrom, type HqBoard } from './adapt'
import { DEPT_WALLS, MANSION_ROOM_ART, ROOM_ART, STATION_ART, WING_WALLS } from './art'
import { HqCast, HqCastContext } from './cast'
import { showDeptActions, type DeptActionTexts } from './deptActions'
import { useDeptService } from './useDeptService'
import { HqHandoffFeed } from './handoffFeed'
import { hqPhoneListFrom } from './list'
import { NeedYouChip } from './NeedYouChip'
import { Plane, type Seated } from './Plane'
import type { RoomView } from './Room'
import { Sky, useSkyPhase } from './Sky'
import { useHqStage } from './Stage'
import { useMotionAllowed } from './useMotionAllowed'
import { HqViewport } from './visible'
import { deptWalls } from './walls'
import { HatContext, useHqHat } from './season'

const SIDE = 24
const CHIP_SPACE = 52
const GROUND = 10

type Props = {
    workspaceName: string | null
    workspaceId: number | null
    coworkers: readonly HomeCoworker[]
    boxes: readonly Box[]
    chiefOfStaff: boolean
    // The Chief of Staff's last run is still going.
    chiefRunning: boolean
    // The board is ready and fresh, and the machine is not away.
    healthy: boolean
    // Home's value: true while another screen is over it.
    covered: SharedValue<boolean> | null
    topInset: number
    bottomInset: number
    // Home's pinned faces: the guests' third rank in Chief's Office.
    pinned: readonly string[]
    onOpen(coworker: HomeCoworker): void
    onOpenForeman(): void
    // A Dept. changed through the Crew Cubed service: Home reads the board again.
    onBoardChanged?(): void
}

function structureOf(input: HqInput): string {
    return JSON.stringify([input.workspaceName, !!input.chiefOfStaff, input.depts.map(dept => [dept.id, dept.name, dept.createdAt]), input.members.map(member => [member.id, member.name, member.deptId, member.order])])
}

function usePlane(input: HqInput): { key: string; plane: HqPlane } {
    const key = structureOf(input)
    // Rebuilt only when the building changes, not on every status read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const plane = useMemo(() => hqFloors(input), [key])
    return { key, plane }
}

// The board's reads as the stage's: each new list of coworkers from a healthy board is one good read.
function useRead(board: HqBoard, workspaceId: string | null): { workspaceId: string; id: number } | null {
    const [reads, setReads] = useState<{ coworkers: HqBoard['coworkers']; id: number } | null>(null)
    if (board.healthy && reads?.coworkers !== board.coworkers) setReads({ coworkers: board.coworkers, id: (reads?.id ?? 0) + 1 })
    return workspaceId && reads ? { workspaceId, id: reads.id } : null
}

function useHandoffs(board: HqBoard, drawn: ReadonlySet<string>): readonly HqHandoff[] {
    const feed = useRef(new HqHandoffFeed())
    const [handoffs, setHandoffs] = useState<readonly HqHandoff[]>([])
    useEffect(() => {
        if (!board.healthy) return
        const now = Date.now()
        const fresh = feed.current.read(board.coworkers, drawn, now)
        setHandoffs(current => {
            const kept = current.filter(each => now - Date.parse(each.at) <= HQ_HANDOFF_MAX_AGE_MS)
            return fresh.length === 0 && kept.length === current.length ? current : [...kept, ...fresh]
        })
    }, [board.coworkers, board.healthy, drawn])
    return handoffs
}

export function HqScreen({ workspaceName, workspaceId: workspaceNumber, coworkers, boxes, chiefOfStaff, chiefRunning, healthy, covered, topInset, bottomInset, pinned, onOpen: openCoworker, onOpenForeman, onBoardChanged = () => {} }: Props) {
    const board = useMemo<HqBoard>(() => ({ workspaceName, coworkers, boxes, chiefOfStaff: chiefOfStaff ? { running: chiefRunning } : null, healthy }), [workspaceName, coworkers, boxes, chiefOfStaff, chiefRunning, healthy])
    const workspaceId = workspaceNumber === null ? null : String(workspaceNumber)
    const onOpen = (id: string) => {
        const coworker = coworkers.find(each => each.id === id)
        if (coworker) openCoworker(coworker)
    }
    const t = useTranslations('mobileHq.hq')
    const tCommon = useTranslations('mobileCommon')
    const window = useWindowDimensions()
    const input = useMemo(() => hqInputFrom(board), [board])
    const { key: planeKey, plane } = usePlane(input)
    const customCubes = useCustomCubeCodes()
    const pictureNames = usePictureNames() // [CREW-CUBED] library pictures that are cubes
    const faces = useMemo(() => hqFacesFrom(board, environment.apiUrl, pictureNames, customCubes), [board, pictureNames, customCubes])
    const statuses = useMemo(() => hqStatusesFrom(input, plane.chief?.id ?? null), [input, plane.chief])
    const motion = useMotionAllowed(covered)
    const phase = useSkyPhase(motion.hidden)
    const walls = useMemo(() => deptWalls(plane, DEPT_WALLS.length), [plane])
    // [CREW-CUBED] Home Base: in the mansion a Wing shows its own wall. The plane is rebuilt when a Wing is renamed.
    const wings = useMemo(() => (input.setId === 'mansion' ? hqWingWalls(plane, input.depts) : null), [plane, input.setId, input.depts])
    const cast = useMemo(() => new HqCast(), [])
    const hat = useHqHat()

    const vertical = useRef<ScrollViewInstance>(null)
    const horizontal = useRef<ScrollViewInstance>(null)
    const topPad = topInset + CHIP_SPACE
    const inset = useMemo(() => ({ left: Math.max(SIDE, (window.width - plane.width) / 2), top: Math.max(topPad, window.height - bottomInset - GROUND - plane.height) }), [window.width, window.height, plane, topPad, bottomInset])
    const [viewport] = useState(() => new HqViewport(window.width, window.height, plane, inset))
    useLayoutEffect(() => viewport.place(window.width, window.height, plane, inset), [viewport, window.width, window.height, plane, inset])
    const view = useCallback(() => viewport.seen(), [viewport])
    const [mounted, setMounted] = useState<HqRect | null>(() => viewport.mounted())

    const list = useMemo(() => hqPhoneListFrom(input, { chiefsOffice: t('chiefsOffice'), executiveSuite: t('executiveSuite'), noDept: t('noDept'), untitledDept: t('untitledDept'), chiefOfStaff: t('chiefOfStaff') }), [input, t])
    // What Crew HQ calls a Dept.: Chief's own reads "Chief's Office" (answer 3).
    const deptName = (deptId: string | null) => (deptId && list.depts.get(deptId)?.label) || t('untitledDept')
    const stations = useMemo(() => (input.setId === 'mansion' ? hqWingStations(plane, input.depts) : null), [plane, input.setId, input.depts])
    const signOf = (room: HqRoom): string | null => (room.kind === 'dept' ? deptName(room.deptId) : room.kind === 'executive' ? (wings ? (list.depts.get(room.deptId ?? '')?.hubName ?? t('untitledDept')) : t('executiveSuite')) : room.kind === 'chiefs-desk' ? t('chiefsOffice') : null)

    const rooms = useMemo(
        () =>
            plane.floors.map((floor: HqFloor) =>
                floor.rooms.map((room): RoomView => {
                    const lit = room.kind === 'dept' || room.kind === 'executive' || room.kind === 'chiefs-desk' ? room.desks.some(desk => desk.memberId && statuses.get(desk.memberId) === 'working') : room.kind !== 'lobby' && room.kind !== 'breakroom' && !!plane.chief && statuses.get(plane.chief.id) === 'working'
                    const wing = wings?.get(room)
                    const art = room.kind === 'dept' ? (wing ? WING_WALLS[wing] : DEPT_WALLS[walls.get(room) ?? 0]) : ((wings && MANSION_ROOM_ART[room.kind]) ?? ROOM_ART[room.kind])
                    const text = signOf(room)
                    const station = stations?.get(room)
                    return { sign: text ? { text, deptId: room.deptId } : null, lit, art, ...(station ? { station: STATION_ART[station] } : {}) }
                })
            ),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- signOf reads the list and t, both covered
        [plane, statuses, walls, wings, stations, list, t]
    )

    const seated = useMemo(() => {
        const byId = new Map<string, Seated>()
        for (const floor of plane.floors)
            for (const room of floor.rooms)
                for (const desk of room.desks) {
                    const id = desk.memberId
                    const face = id ? faces.get(id) : undefined
                    const status = id ? statuses.get(id) : undefined
                    if (!id || !face || !status) continue
                    const name = id === HQ_CHIEF_OF_STAFF_ID ? null : board.coworkers.find(coworker => coworker.id === id)?.name
                    byId.set(id, { id, status, face, label: t('characterLabel', { name: name ?? t('chiefOfStaff'), dept: room.kind === 'dept' || room.kind === 'executive' ? deptName(room.deptId) : t('chiefsOffice'), status: t(`status.${status}` as 'status.idle') }) })
                }
        return byId
        // eslint-disable-next-line react-hooks/exhaustive-deps -- deptName reads the list and t, both covered
    }, [plane, faces, statuses, board.coworkers, list, t])

    const drawn = useMemo(() => new Set(seated.keys()), [seated])
    const handoffs = useHandoffs(board, drawn)
    const read = useRead(board, workspaceId)
    const stage = useHqStage({ plane, planeKey, statuses, healthy: input.healthy, handoffs, read, hidden: motion.hidden, reducedMotion: motion.reducedMotion, pinned }, cast, view)

    const waiting = useMemo(() => {
        const inOrder = plane.floors.flatMap(floor => floor.rooms.flatMap(room => room.desks.flatMap(desk => (desk.memberId && statuses.get(desk.memberId) === 'waiting' ? [desk.memberId] : []))))
        return [...inOrder, ...plane.undrawn.filter(id => statuses.get(id) === 'waiting')]
    }, [plane, statuses])

    const pick = (id: string) => (id === HQ_CHIEF_OF_STAFF_ID ? onOpenForeman() : onOpen(id))

    const settled = () => {
        setMounted(viewport.mounted())
        if (!motion.hidden) stage.ask()
    }
    const onVertical = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        viewport.scrolled('y', event.nativeEvent.contentOffset.y)
    }
    const onHorizontal = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        viewport.scrolled('x', event.nativeEvent.contentOffset.x)
    }

    const show = (id: string) => {
        const seat = plane.floors.flatMap(floor => floor.rooms.flatMap(room => room.desks)).find(desk => desk.memberId === id)
        if (!seat) return onOpen(id)
        const animated = !motion.reducedMotion
        horizontal.current?.scrollTo({ x: Math.max(0, seat.x + inset.left - window.width / 2), animated })
        vertical.current?.scrollTo({ y: Math.max(0, seat.y + inset.top - window.height / 2), animated })
    }

    const deptTexts = (label: string, hubName: string, deptId: string): DeptActionTexts => ({
        title: label,
        newDept: t('newDept'),
        rename: t('rename'),
        delete: t('delete'),
        cancel: tCommon('actions.cancel'),
        newDeptPrompt: t('newDeptPrompt'),
        renamePrompt: t('renamePrompt', { name: label }),
        create: t('create'),
        save: t('save'),
        deleteTitle: t('deleteTitle', { name: label }),
        deleteBody: t('deleteBody'),
        askCreate: newName => t('askCreate', { name: newName }),
        askRename: newName => t('askRename', { name: hubName, id: deptId, newName }),
        askDelete: t('askDelete', { name: hubName, id: deptId }),
        noChiefOfStaff: t('noChiefOfStaff'),
        onlyAdmin: t('onlyAdmin'),
        ok: t('ok'),
    })
    const deptService = useDeptService(onBoardChanged)
    const ask = (text: string) => {
        setPendingAsk(text)
        router.push({ pathname: '/chat/[id]', params: { id: LAST_CONVERSATION } })
    }
    const chiefOfStaffOn = board.chiefOfStaff !== null

    const deptActions = (deptId: string) => {
        const words = list.depts.get(deptId)
        const label = words?.label ?? t('untitledDept')
        const hubName = words?.hubName ?? label
        showDeptActions({ deptId, currentName: hubName, chiefOfStaff: chiefOfStaffOn, texts: deptTexts(label, hubName, deptId), ask, service: deptService })
    }

    return (
        <HqCastContext value={cast}>
            <View testID="crew-hq" style={styles.fill}>
                <>
                <Sky phase={phase} reducedMotion={motion.reducedMotion} width={window.width} />
                <ScrollView ref={vertical} style={styles.fill} onScroll={onVertical} scrollEventThrottle={64} onScrollEndDrag={settled} onMomentumScrollEnd={settled} contentContainerStyle={{ minHeight: window.height, paddingTop: inset.top, paddingBottom: bottomInset + GROUND }} showsVerticalScrollIndicator={false} contentInsetAdjustmentBehavior="never">
                    <ScrollView ref={horizontal} horizontal onScroll={onHorizontal} scrollEventThrottle={64} onScrollEndDrag={settled} onMomentumScrollEnd={settled} contentContainerStyle={{ paddingHorizontal: inset.left }} showsHorizontalScrollIndicator={false} nestedScrollEnabled>
                        <HatContext value={hat}>
                            <Plane plane={plane} rooms={rooms} seated={seated} phase={phase} padding={HQ_CORPORATE_MAP.roomPadding} mounted={mounted} acting={id => cast.heldBy(id).acting} folders={stage.folders} deskItems={stage.deskItems} onPick={pick} onDept={deptActions} />
                        </HatContext>
                    </ScrollView>
                </ScrollView>
                </>
                <View pointerEvents="box-none" style={[styles.chipRow, { top: topInset + 10 }]}>
                    <NeedYouChip waiting={waiting} drawn={id => seated.has(id)} onShow={show} onOpen={id => pick(id)} />
                </View>
            </View>
        </HqCastContext>
    )
}


const styles = StyleSheet.create({
    fill: { flex: 1 },
    chipRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 8 },
    toggle: { minHeight: 32, justifyContent: 'center', borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 4 },
    toggleText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
})

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The building on the phone, as the desktop's HQ/Building.tsx and HQ/Overlay.tsx draw it: the roof and
// its sign, the elevator shaft, the floors, and one overlay that holds every piece of furniture, desk,
// character and extra in building units, so a walk or a ride never changes a character's parent.
// Characters sit behind their desks: back row, back desks, front row, front desks.

import { hqBeds, hqFixtureKey, hqPoseFor, type HqPlane, type HqProp, type HqRect, type HqSkyPhase, type HqStatus } from '@rerun/contracts'
import { Image } from 'expo-image'
import { memo, use, useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'

import { AppText } from '@/components/ui/AppText'

import type { HqFace } from './adapt'
import { BED_ART, BED_HEIGHT, BED_WIDTH, FAMILY_ART, FAMILY_STRIP, CHIEF_CHAIR_HEIGHT, CHIEF_CHAIR_WIDTH, CHIEF_DESK_HEIGHT, CHIEF_DESK_WIDTH, DESK_ART, DESK_HEIGHT, DESK_WIDTH, ROOM_FURNITURE, type HqFurniture } from './art'
import { HqCastContext } from './cast'
import { Character } from './Character'
import { LampOn, ScreenLit } from './Decor'
import { DeskFolder, DeskItem, Extras } from './Props'
import { Floor, type RoomView } from './Room'
import { inside } from './visible'

export type Seated = { id: string; label: string; face: HqFace; status: HqStatus }

type Props = {
    plane: HqPlane
    rooms: readonly (readonly RoomView[])[]
    seated: ReadonlyMap<string, Seated>
    phase: HqSkyPhase
    padding: number
    // Characters whose desk is outside it are not mounted, unless a scene is moving them.
    mounted: HqRect | null
    acting: (id: string) => boolean
    folders: ReadonlyMap<string, number>
    deskItems: ReadonlyMap<string, HqProp>
    onPick(id: string): void
    onDept(deptId: string): void
}

function Hanging({ item, fixture, style }: { item: HqFurniture; fixture: string; style: object }) {
    const cast = use(HqCastContext)
    const turn = useSharedValue(0)
    useEffect(() => cast?.registerFixture(fixture, { turn }), [cast, fixture, turn])
    const swung = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }))
    return (
        <Animated.View pointerEvents="none" style={[style, styles.hanging, swung]}>
            <Image source={item.source} contentFit="fill" style={StyleSheet.absoluteFill} />
        </Animated.View>
    )
}

function Furniture({ plane }: { plane: HqPlane }) {
    return plane.floors.flatMap((floor, index) =>
        floor.rooms.flatMap(room =>
            (ROOM_FURNITURE[room.kind] ?? []).flatMap((item, order) => {
                const spot = room.spots.find(each => each.kind === item.spot)
                if (!spot) return []
                const at = { position: 'absolute' as const, left: spot.x + item.dx - item.width / 2, top: floor.floorLine - item.height - (item.rise ?? 0), width: item.width, height: item.height, zIndex: item.front ? 7 : 2 }
                const key = `${index}-${room.x}-${order}`
                if (item.hangs) return [<Hanging key={key} item={item} fixture={hqFixtureKey(index, item.spot)} style={at} />]
                return [<Image key={key} source={item.source} contentFit="fill" style={at} pointerEvents="none" />]
            })
        )
    )
}

function FamilyCover({ top, width, height }: { top: number; width: number; height: number }) {
    const tile = (FAMILY_ART.width * height) / FAMILY_ART.height
    return (
        <View testID="hq-family-cover" pointerEvents="none" style={{ position: 'absolute', top, left: 0, width, height, zIndex: 8, overflow: 'hidden', borderBottomWidth: 2, borderBottomColor: '#b8893a' }}>
            {Array.from({ length: Math.ceil(width / tile) }, (_, index) => (
                <Image key={index} source={FAMILY_ART.source} contentFit="fill" style={{ position: 'absolute', top: 0, left: index * tile, width: tile, height }} />
            ))}
        </View>
    )
}

function Beds({ plane }: { plane: HqPlane }) {
    return plane.floors.flatMap(floor =>
        floor.rooms.flatMap(room => (room.beds ?? []).map(bed => <Image key={`bed-${bed.index}`} source={BED_ART} contentFit="fill" pointerEvents="none" style={{ position: 'absolute', left: bed.x - BED_WIDTH / 2, top: bed.y - BED_HEIGHT, width: BED_WIDTH, height: BED_HEIGHT, zIndex: 4 }} />))
    )
}

function Desks({ plane, seated }: { plane: HqPlane; seated: ReadonlyMap<string, Seated> }) {
    const home = plane.floors.some(floor => floor.kind === 'family')
    return plane.floors.flatMap(floor =>
        floor.rooms.flatMap(room =>
            room.desks.flatMap(desk => {
                const key = `${room.x}-${desk.index}-${desk.y}`
                if (room.kind === 'chiefs-desk' && !home)
                    return [
                        <Image key={`${key}-chair`} source={DESK_ART.chiefChair} contentFit="fill" pointerEvents="none" style={{ position: 'absolute', left: desk.x - CHIEF_CHAIR_WIDTH / 2, top: desk.y - CHIEF_CHAIR_HEIGHT - 4, width: CHIEF_CHAIR_WIDTH, height: CHIEF_CHAIR_HEIGHT, zIndex: 2 }} />,
                        <Image key={key} source={DESK_ART.chiefDesk} contentFit="fill" pointerEvents="none" style={{ position: 'absolute', left: desk.x - CHIEF_DESK_WIDTH / 2, top: desk.y - CHIEF_DESK_HEIGHT + 2, width: CHIEF_DESK_WIDTH, height: CHIEF_DESK_HEIGHT, zIndex: 4 }} />,
                    ]
                const back = desk.y !== floor.floorLine
                const who = desk.memberId ? seated.get(desk.memberId) : undefined
                const look = who ? hqPoseFor(who.status) : null
                return [
                    <View key={key} pointerEvents="none" style={[styles.desk, { left: desk.x - DESK_WIDTH / 2, top: desk.y - DESK_HEIGHT + 2, zIndex: back ? 2 : 4 }, back && styles.backDesk]}>
                        <Image source={DESK_ART.desk} contentFit="fill" style={styles.deskBase} />
                        {look?.lampOn && (
                            <View style={StyleSheet.absoluteFill}>
                                <LampOn width={DESK_WIDTH} height={DESK_HEIGHT} />
                            </View>
                        )}
                        {look?.screenLit && (
                            <View style={StyleSheet.absoluteFill}>
                                <ScreenLit width={DESK_WIDTH} height={DESK_HEIGHT} />
                            </View>
                        )}
                    </View>,
                ]
            })
        )
    )
}

function PlaneView({ plane, rooms, seated, phase, padding, mounted, acting, folders, deskItems, onPick, onDept }: Props) {
    const seats = new Map<string, { x: number; y: number; back: boolean }>()
    for (const floor of plane.floors) for (const room of floor.rooms) for (const desk of room.desks) if (desk.memberId) seats.set(desk.memberId, { x: desk.x, y: desk.y, back: desk.y !== floor.floorLine })
    const beds = hqBeds(plane)
    return (
        <View testID="hq-plane" style={{ width: plane.width, height: plane.height }}>
            <View style={[styles.roof, { height: plane.roofHeight, width: plane.width }]}>
                <View style={styles.roofBand} />
                {plane.roofSign && (
                    <View style={styles.roofSign}>
                        <AppText style={styles.roofSignText} numberOfLines={1}>
                            {plane.roofSign}
                        </AppText>
                    </View>
                )}
            </View>
            <View style={[styles.shaft, { width: plane.elevator.width, top: plane.roofHeight, height: plane.height - plane.roofHeight }]} />
            {plane.floors.map((floor, index) => (
                <Floor key={`${floor.kind}-${floor.top}`} floor={floor} width={plane.width} elevatorWidth={plane.elevator.width} rooms={rooms[index]} padding={padding} phase={phase} onDept={onDept} />
            ))}
            <View style={[styles.overlay, { width: plane.width, height: plane.height }]} pointerEvents="box-none">
                <Furniture plane={plane} />
                <Desks plane={plane} seated={seated} />
                <Beds plane={plane} />
                {[...seats].map(([id, seat]) => {
                    const who = seated.get(id)
                    if (!who) return null
                    // [CREW-CUBED] Home Base: a Crew Member switched off sleeps in its bed downstairs.
                    const bed = who.status === 'offline' ? beds.get(id) : undefined
                    const at = bed ? { ...bed, back: false } : seat
                    if (!inside(mounted, at.x, at.y) && !acting(id)) return null
                    return <Character key={id} id={id} label={who.label} face={who.face} status={who.status} x={at.x} y={at.y} back={at.back} onPick={onPick} />
                })}
                <Extras />
                {[...folders.keys()].map(memberId => {
                    const seat = seats.get(memberId)
                    return seat ? <DeskFolder key={`folder-${memberId}`} x={seat.x} y={seat.y} /> : null
                })}
                {[...deskItems].map(([memberId, prop]) => {
                    const seat = seats.get(memberId)
                    return seat ? <DeskItem key={`item-${memberId}`} prop={prop} x={seat.x} y={seat.y} /> : null
                })}
                {plane.floors.map(floor => (floor.kind === 'family' ? <FamilyCover key="family" top={floor.top} width={plane.width} height={floor.height - FAMILY_STRIP} /> : null))}
            </View>
            <View pointerEvents="none" style={[styles.ground, { top: plane.height, width: plane.width }]} />
        </View>
    )
}

export const Plane = memo(PlaneView)

const styles = StyleSheet.create({
    roof: { position: 'absolute', top: 0, left: 0, justifyContent: 'flex-end', paddingLeft: 72, paddingBottom: 6, borderBottomWidth: 6, borderBottomColor: '#39404d' },
    roofBand: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%', backgroundColor: '#4b5563' },
    roofSign: { alignSelf: 'flex-start', maxWidth: '80%', borderRadius: 6, paddingHorizontal: 14, paddingVertical: 3, backgroundColor: '#4a35ec' },
    roofSignText: { fontSize: 14, lineHeight: 18, fontWeight: '700', letterSpacing: 0.3, color: '#ffffff' },
    shaft: { position: 'absolute', left: 0, backgroundColor: '#3d434f' },
    overlay: { position: 'absolute', top: 0, left: 0 },
    desk: { position: 'absolute', width: DESK_WIDTH, height: DESK_HEIGHT, transformOrigin: '50% 100%' },
    backDesk: { transform: [{ scale: 0.92 }] },
    deskBase: { position: 'absolute', left: -5, right: -5, bottom: -2, height: 26 },
    hanging: { transformOrigin: '50% 0%' },
    ground: { position: 'absolute', left: 0, height: 10, backgroundColor: '#5b6474' },
})

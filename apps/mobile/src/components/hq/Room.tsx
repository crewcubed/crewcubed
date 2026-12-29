// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One floor of the plane and its rooms, as the desktop's HQ/Floor.tsx and HQ/Room.tsx: the elevator
// door, each room's back wall tiled from the set's art with its door and sign, the corridor that pads
// the floor to the building's width, and the tint of the hour. Characters live in the plane's overlay.

import { hqStairsPaths, type HqFloor, type HqRoom, type HqSkyPhase } from '@rerun/contracts'
import { Image as Tile, Pressable, StyleSheet, View } from 'react-native'

import Svg, { Path } from 'react-native-svg'

import { AppText } from '@/components/ui/AppText'
import { BRAND_NAME } from '@/config/brand'

import { DESK_ART, DOOR_WIDTH, HALLWAY_ART, MANSION_HALLWAY_ART, MANSION_ROOM_ART, PENTHOUSE_WALL_KINDS, STAIRWELL_ART, TERRACE_ART } from './art'
import { Door } from './Decor'

export type RoomSign = { text: string; deptId: string | null }
export type RoomView = { sign: RoomSign | null; lit: boolean; art: { source: number; width: number; height: number }; station?: number }

// The desktop's `.hq-<phase> .hq-room::after` tints (HQ/hq.css).
const TINT: Record<HqSkyPhase, string | null> = { dawn: 'rgba(255,190,160,0.06)', day: null, sunset: 'rgba(255,140,80,0.08)', night: 'rgba(8,12,32,0.55)' }
const LOBBY_SIGN_SPAN = 200
const LIT_AT_NIGHT = 'rgba(255,214,120,0.1)'

// Repeats a picture across `width` from `offset` (a background-position), each copy as tall as the room:
// the desktop's `background-size: auto 100%` with `repeat-x`.
function Tiled({ art, width, height, offset }: { art: { source: number; width: number; height: number }; width: number; height: number; offset: number }) {
    const tile = (art.width * height) / art.height
    const first = (((offset % tile) + tile) % tile) - tile
    const copies = Math.ceil((width - first) / tile)
    return (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width, height, overflow: 'hidden' }}>
            {Array.from({ length: copies }, (_, index) => (
                <Tile key={index} source={art.source} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: first + index * tile, width: tile, height }} />
            ))}
        </View>
    )
}

type RoomProps = RoomView & { room: HqRoom; height: number; padding: number; floorStart: number; drawnWidth: number; home: boolean; phase: HqSkyPhase; onDept(deptId: string): void }

function Room({ room, height, sign, lit, art, padding, floorStart, drawnWidth, home, phase, onDept }: RoomProps) {
    const desks = room.kind === 'dept' || room.kind === 'executive'
    const tint = phase === 'night' && lit ? LIT_AT_NIGHT : TINT[phase]
    const offset = desks ? padding : PENTHOUSE_WALL_KINDS.has(room.kind) ? floorStart - room.x : 0
    return (
        <View style={[styles.room, { left: room.x, width: drawnWidth, height }, room.kind === 'chiefs-desk' || room.kind === 'family' || PENTHOUSE_WALL_KINDS.has(room.kind) || room.kind === 'balcony' ? null : styles.edge]}>
            {room.kind === 'balcony' ? (
                <>
                    <Tiled art={TERRACE_ART} width={drawnWidth} height={height} offset={0} />
                    <Tile source={art.source} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: 0, width: (art.width * height) / art.height, height }} />
                    <View pointerEvents="none" style={styles.railing} />
                </>
            ) : (
                <Tiled art={art} width={drawnWidth} height={height} offset={offset} />
            )}
            {room.kind === 'lobby' && !home && (
                <View pointerEvents="none" style={[styles.lobbySign, { left: (room.spots.find(spot => spot.kind === 'mail-desk')?.x ?? room.x) - room.x - LOBBY_SIGN_SPAN / 2 }]}>
                    <AppText style={styles.lobbySignText} numberOfLines={1}>
                        {BRAND_NAME}
                    </AppText>
                </View>
            )}
            {desks && (
                <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: drawnWidth - DOOR_WIDTH }}>
                    <Door height={height} />
                </View>
            )}
            {tint && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />}
            {sign && (
                <View style={styles.signRow} accessibilityRole="header">
                    {sign.deptId ? (
                        <Pressable testID={`hq-sign-${sign.deptId}`} accessibilityRole="button" accessibilityLabel={sign.text} onPress={() => sign.deptId && onDept(sign.deptId)} hitSlop={8} style={[styles.sign, room.kind === 'chiefs-desk' && styles.chiefSign]}>
                            <AppText style={[styles.signText, room.kind === 'chiefs-desk' && styles.chiefSignText]} numberOfLines={1}>
                                {sign.text}
                            </AppText>
                        </Pressable>
                    ) : (
                        <View style={[styles.sign, room.kind === 'chiefs-desk' && styles.chiefSign]}>
                            <AppText style={[styles.signText, room.kind === 'chiefs-desk' && styles.chiefSignText]} numberOfLines={1}>
                                {sign.text}
                            </AppText>
                        </View>
                    )}
                </View>
            )}
        </View>
    )
}

// One flight, from the left of this floor up to the right of the floor above.
function Stairs({ left, width, height, tint }: { left: number; width: number; height: number; tint: string | null }) {
    const paths = hqStairsPaths(width, height)
    return (
        <View testID="hq-stairs" pointerEvents="none" style={[styles.stairs, { left, width, height }]}>
            <Tiled art={STAIRWELL_ART} width={width} height={height} offset={0} />
            <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                <Path d={paths.fill} fill="#5a3a22" />
                <Path d={paths.panel} fill="#6d4729" stroke="#3f2816" strokeWidth={1} strokeLinejoin="round" />
                <Path d={paths.runner} fill="none" stroke="#a81f2b" strokeWidth={4} strokeLinejoin="round" />
                <Path d={paths.runner} fill="none" stroke="#e2b653" strokeWidth={1} strokeDasharray="3 2" />
                <Path d={paths.balusters} fill="none" stroke="#f1e6cf" strokeWidth={1.5} />
                <Path d={paths.rail} fill="none" stroke="#3b2413" strokeWidth={3.5} strokeLinecap="round" />
                <Path d={paths.newel} fill="none" stroke="#3b2413" strokeWidth={5} strokeLinecap="round" />
            </Svg>
            {tint && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />}
        </View>
    )
}

type FloorProps = { floor: HqFloor; width: number; elevatorWidth: number; stairsWidth: number; rooms: readonly RoomView[]; padding: number; phase: HqSkyPhase; onDept(deptId: string): void }

export function Floor({ floor, width, elevatorWidth, stairsWidth, rooms, padding, phase, onDept }: FloorProps) {
    const last = floor.rooms[floor.rooms.length - 1]
    const runsOn = floor.kind === 'chiefs-office' || floor.kind === 'lobby' || floor.kind === 'family'
    const end = last ? (runsOn ? width : last.x + last.width) : elevatorWidth + stairsWidth
    const landingTint = phase === 'night' && rooms[0]?.lit ? LIT_AT_NIGHT : TINT[phase]
    return (
        <View style={[styles.floor, { top: floor.top, width, height: floor.height }]}>
            <Tile source={floor.kind === 'chiefs-office' ? DESK_ART.elevatorChief : DESK_ART.elevator} resizeMode="stretch" style={{ position: 'absolute', bottom: 0, left: 0, width: elevatorWidth, height: floor.height }} />
            {stairsWidth > 0 &&
                (floor.kind === 'family' ? (
                    <View style={{ position: 'absolute', left: elevatorWidth, width: stairsWidth, height: floor.height }}>
                        <Tiled art={MANSION_ROOM_ART.family ?? MANSION_HALLWAY_ART} width={stairsWidth} height={floor.height} offset={stairsWidth} />
                        {landingTint && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: landingTint }]} />}
                    </View>
                ) : (
                    <Stairs left={elevatorWidth} width={stairsWidth} height={floor.height} tint={TINT[phase]} />
                ))}
            {floor.rooms.map((room, at) => (
                <Room key={`${room.kind}-${room.x}`} room={room} height={floor.height} padding={padding} floorStart={floor.rooms[0].x} drawnWidth={runsOn && room === last ? width - room.x : room.width} home={stairsWidth > 0} phase={phase} onDept={onDept} {...rooms[at]} />
            ))}
            {end < width && (
                <View style={[styles.room, styles.edge, { left: end, width: width - end, height: floor.height }]}>
                    <Tiled art={stairsWidth > 0 ? MANSION_HALLWAY_ART : HALLWAY_ART} width={width - end} height={floor.height} offset={0} />
                    {TINT[phase] && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: TINT[phase] }]} />}
                </View>
            )}
            <View pointerEvents="none" style={styles.floorLine} />
        </View>
    )
}

const styles = StyleSheet.create({
    stairs: { position: 'absolute', bottom: 0, overflow: 'hidden' },
    floor: { position: 'absolute', left: 0 },
    floorLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: '#39404d' },
    room: { position: 'absolute', top: 0, overflow: 'hidden' },
    edge: { borderLeftWidth: 2, borderLeftColor: '#b3bcc9' },
    railing: { position: 'absolute', left: 0, right: 0, bottom: 14, height: 44, borderTopWidth: 4, borderTopColor: '#c9a24a', backgroundColor: 'rgba(200,225,240,0.2)' },
    lobbySign: { position: 'absolute', top: 34, width: LOBBY_SIGN_SPAN, alignItems: 'center' },
    lobbySignText: { borderWidth: 2, borderColor: '#c9a24a', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 2, fontSize: 12, lineHeight: 15, fontWeight: '700', letterSpacing: 1, color: '#f5d27a', backgroundColor: '#3b2414', overflow: 'hidden' },
    signRow: { position: 'absolute', top: 5, left: 10, right: 10, alignItems: 'center' },
    sign: { maxWidth: '100%', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: '#374151' },
    chiefSign: { paddingHorizontal: 12, paddingVertical: 3, backgroundColor: '#7c2d12' },
    signText: { fontSize: 11, lineHeight: 15, fontWeight: '600', color: '#ffffff' },
    chiefSignText: { fontSize: 13, lineHeight: 17 },
})

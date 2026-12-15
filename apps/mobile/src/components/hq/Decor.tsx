// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The set's small vector pieces, drawn as the desktop's SVG files draw them (HQ/art/corporate/*.svg,
// HQ/Props.tsx, HQ/Character.tsx): the status layers of a desk, the door, the sky's sun and clouds, the
// stars, the city, the status marks and every prop a scene hands around. Hidden from screen readers.

import type { HqProp, HqStatusMark } from '@rerun/contracts'
import type { ReactElement } from 'react'
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'

export function LampOn({ width, height }: { width: number; height: number }) {
    return (
        <Svg width={width} height={height} viewBox="0 0 64 44" pointerEvents="none">
            <G transform="translate(0 14)">
                <Path d="M15 -6l14 10h-22z" fill="#ffe27a" opacity={0.55} />
                <Circle cx={15} cy={-5} r={2.5} fill="#fff4b0" />
            </G>
        </Svg>
    )
}

export function ScreenLit({ width, height }: { width: number; height: number }) {
    return (
        <Svg width={width} height={height} viewBox="0 0 64 44" pointerEvents="none">
            <G transform="translate(0 14)">
                <Rect x={45} y={-7} width={14} height={10} rx={1} fill="#9fe3ff" />
                <Rect x={40} y={-12} width={24} height={18} rx={4} fill="#9fe3ff" opacity={0.25} />
            </G>
        </Svg>
    )
}

export function Door({ height }: { height: number }) {
    return (
        <Svg width={24} height={height} viewBox="0 0 24 120" preserveAspectRatio="none" pointerEvents="none">
            <Rect x={1} y={50} width={22} height={58} rx={2} fill="#8b6b4e" />
            <Rect x={3} y={52} width={18} height={56} rx={1} fill="#a07d5c" />
            <Circle cx={17} cy={80} r={1.6} fill="#e8c46a" />
        </Svg>
    )
}

export function SunAndClouds({ width }: { width: number }) {
    return (
        <Svg width={width} height={width / 2} viewBox="0 0 800 400" pointerEvents="none">
            <Circle cx={640} cy={90} r={38} fill="#fff6c2" opacity={0.9} />
            <G fill="#fff" opacity={0.85}>
                <Ellipse cx={160} cy={80} rx={60} ry={16} />
                <Ellipse cx={200} cy={68} rx={36} ry={16} />
                <Ellipse cx={420} cy={140} rx={70} ry={14} />
                <Ellipse cx={460} cy={128} rx={34} ry={14} />
            </G>
        </Svg>
    )
}

// As HQ/art/corporate/stars.svg: 60 stars on one pattern, and a crescent moon.
const STARS = Array.from({ length: 60 }, (_, i) => ({ cx: (i * 97) % 800, cy: (i * 53) % 300, r: 1 + (i % 3) * 0.5 }))

export function Stars({ width }: { width: number }) {
    return (
        <Svg width={width} height={width / 2} viewBox="0 0 800 400" pointerEvents="none">
            <Circle cx={660} cy={80} r={26} fill="#f1f5f9" />
            <Circle cx={672} cy={72} r={22} fill="#0b1226" />
            <G fill="#fff" opacity={0.8}>
                {STARS.map(star => (
                    <Circle key={`${star.cx}-${star.cy}`} cx={star.cx} cy={star.cy} r={star.r} />
                ))}
            </G>
        </Svg>
    )
}

const TOWERS: readonly [number, number, number, number][] = [
    [0, 110, 60, 90], [60, 60, 48, 140], [108, 130, 70, 70], [178, 30, 40, 170], [218, 90, 64, 110], [282, 140, 50, 60], [332, 50, 58, 150],
    [390, 105, 72, 95], [462, 20, 44, 180], [506, 80, 60, 120], [566, 125, 54, 75], [620, 40, 48, 160], [668, 100, 70, 100], [738, 65, 62, 135],
]

export function City({ width, dim }: { width: number; dim: boolean }) {
    const copies = Math.max(1, Math.ceil(width / 800))
    return (
        <Svg width={copies * 800} height={200} viewBox={`0 0 ${copies * 800} 200`} pointerEvents="none">
            <G fill={dim ? '#39404f' : '#7f8aa3'} opacity={0.55}>
                {Array.from({ length: copies }, (_, copy) => TOWERS.map(([x, y, w, h]) => <Rect key={`${copy}-${x}`} x={copy * 800 + x} y={y} width={w} height={h} />))}
            </G>
        </Svg>
    )
}

export function MarkIcon({ mark, size }: { mark: Exclude<HqStatusMark, null>; size: number }) {
    return (
        <Svg width={size} height={size} viewBox="0 0 16 16" pointerEvents="none">
            {mark === 'hand' ? (
                <Path d="M5 8V3.5a1 1 0 0 1 2 0V7V2.5a1 1 0 0 1 2 0V7V3a1 1 0 0 1 2 0v5.5V5.5a1 1 0 0 1 2 0V10a5 5 0 0 1-5 5c-2 0-3-.8-4.2-2.3L2.3 10.4a1 1 0 0 1 1.5-1.3z" fill="#fff" />
            ) : mark === 'warning' ? (
                <>
                    <Path d="M8 1.5 15 14H1z" fill="#fff" />
                    <Path d="M8 6v4M8 11.6v.8" stroke="#e7000b" strokeWidth={1.8} strokeLinecap="round" />
                </>
            ) : (
                <Path d="M3 4h5L3 10h5M9 7h4l-4 5h4" stroke="#fff" strokeWidth={1.6} fill="none" strokeLinejoin="round" />
            )}
        </Svg>
    )
}

export type HqThing = HqProp | 'basketball' | 'bin'

const PROP_ART: Record<HqThing, () => ReactElement> = {
    mug: () => (
        <>
            <Path d="M3 5h8v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#f8fafc" stroke="#475569" />
            <Path d="M11 7h1.5a1.5 1.5 0 0 1 0 3H11" fill="none" stroke="#475569" />
            <Path d="M5 3.5c0-1 1-1 1-2M8 3.5c0-1 1-1 1-2" stroke="#94a3b8" fill="none" />
        </>
    ),
    folder: () => (
        <>
            <Path d="M1 4h5l1.5 1.5H15V14H1z" fill="#f2b84b" stroke="#a16207" />
            <Rect x={3} y={7} width={9} height={1.2} fill="#fff8e1" />
        </>
    ),
    'sticky-note': () => (
        <>
            <Path d="M2 2h12v9l-3 3H2z" fill="#fde047" stroke="#ca8a04" />
            <Path d="M4 6h7M4 8.5h5" stroke="#a16207" strokeWidth={0.8} />
        </>
    ),
    'golf-club': () => (
        <>
            <Path d="M4 1l7 12" stroke="#334155" strokeWidth={1.4} strokeLinecap="round" />
            <Path d="M10 12.5h4v2h-5z" fill="#94a3b8" />
        </>
    ),
    ball: () => <Circle cx={8} cy={8} r={6.5} fill="#fff" stroke="#94a3b8" />,
    cigar: () => (
        <>
            <Rect x={2} y={7} width={10} height={3} rx={1.5} fill="#7c4a24" />
            <Rect x={12} y={7} width={2} height={3} fill="#f97316" />
            <Path d="M14 6c1-1 0-2 1-3" stroke="#cbd5e1" fill="none" />
        </>
    ),
    can: () => (
        <>
            <Rect x={4} y={2} width={8} height={12} rx={2} fill="#dc2626" />
            <Rect x={4} y={6} width={8} height={3} fill="#fff" opacity={0.8} />
        </>
    ),
    dumbbell: () => (
        <>
            <Rect x={4} y={7} width={8} height={2} rx={1} fill="#9ca3af" />
            <Rect x={1.5} y={4.5} width={3} height={7} rx={1} fill="#1f2937" />
            <Rect x={11.5} y={4.5} width={3} height={7} rx={1} fill="#1f2937" />
            <Rect x={2.2} y={5.2} width={1.2} height={5.6} rx={0.6} fill="#d4a24c" />
            <Rect x={12.6} y={5.2} width={1.2} height={5.6} rx={0.6} fill="#d4a24c" />
        </>
    ),
    phone: () => (
        <>
            <Rect x={4.5} y={1.5} width={7} height={13} rx={1.5} fill="#111827" />
            <Rect x={5.5} y={3} width={5} height={9} rx={0.5} fill="#60a5fa" />
        </>
    ),
    'game-controller': () => (
        <>
            <Path d="M3 5h10a2.5 2.5 0 0 1 2.4 3.2l-1 3.3a1.6 1.6 0 0 1-2.7.6L10 10H6l-1.7 2.1a1.6 1.6 0 0 1-2.7-.6l-1-3.3A2.5 2.5 0 0 1 3 5z" fill="#1f2937" />
            <Path d="M4 7.5h2.5M5.25 6.25v2.5" stroke="#e5e7eb" strokeWidth={0.9} />
            <Circle cx={11} cy={7} r={0.8} fill="#ef4444" />
            <Circle cx={12.4} cy={8.4} r={0.8} fill="#22c55e" />
        </>
    ),
    'rubber-duck': () => (
        <>
            <Path d="M2 10c0-2 2-3 4-2.5C6 5 7.5 3 9.5 3S13 4.5 13 6.5c0 1-.6 1.7-1 2 1.5.5 2.5 1.6 2.5 3 0 1.5-2.5 2.5-6 2.5S2 13 2 10z" fill="#facc15" stroke="#ca8a04" strokeWidth={0.6} />
            <Path d="M13 5.8l2.5.7-2.4.9z" fill="#f97316" />
            <Circle cx={10.6} cy={5.4} r={0.7} fill="#111827" />
        </>
    ),
    'paper-ball': () => (
        <>
            <Circle cx={8} cy={8} r={6} fill="#f8fafc" stroke="#94a3b8" />
            <Path d="M4 7l3 2 2-3 3 3M5 11l3-1 2 2" stroke="#cbd5e1" fill="none" strokeWidth={0.8} />
        </>
    ),
    doughnut: () => (
        <>
            <Circle cx={8} cy={8} r={6.5} fill="#d97706" />
            <Circle cx={8} cy={8} r={5.5} fill="#f472b6" />
            <Circle cx={8} cy={8} r={2} fill="#7c2d12" />
            <Path d="M5 5l1 .5M10 4.5l.5 1M11.5 9l-1 .3M5.5 10.5l.6-.8" stroke="#fef08a" strokeWidth={0.8} strokeLinecap="round" />
        </>
    ),
    'delivery-box': () => (
        <>
            <Rect x={1.5} y={4} width={13} height={10} rx={1} fill="#c08a52" stroke="#7c4a24" />
            <Path d="M1.5 7h13M7 4v3M9 4v3" stroke="#7c4a24" />
        </>
    ),
    stapler: () => (
        <>
            <Path d="M1.5 11h13v2.5h-13z" fill="#374151" />
            <Path d="M2 10.5L13 7.5l1 1.5-1 1.5H2z" fill="#dc2626" />
        </>
    ),
    spider: () => (
        <>
            <Path d="M8 8L2 4M8 8L1.5 8M8 8l-6 4M8 8l6-4M8 8h6.5M8 8l6 4" stroke="#111827" strokeWidth={1} />
            <Ellipse cx={8} cy={8.5} rx={3} ry={2.5} fill="#111827" />
            <Circle cx={7} cy={7.8} r={0.5} fill="#ef4444" />
            <Circle cx={9} cy={7.8} r={0.5} fill="#ef4444" />
        </>
    ),
    envelope: () => (
        <>
            <Rect x={1.5} y={4} width={13} height={9} rx={1} fill="#f8fafc" stroke="#64748b" />
            <Path d="M1.5 4.5L8 9l6.5-4.5" stroke="#64748b" fill="none" />
        </>
    ),
    'whoopee-cushion': () => (
        <>
            <Path d="M2 10c0-3.5 2.8-5.5 6-5.5s6 2 6 5.5c0 2-2.7 3-6 3s-6-1-6-3z" fill="#ec4899" stroke="#9d174d" strokeWidth={0.7} />
            <Path d="M7 13h2l.6 2h-3.2z" fill="#be185d" />
            <Path d="M5 8.5c1-1.2 2-1.6 3-1.6" stroke="#fbcfe8" strokeWidth={0.8} fill="none" strokeLinecap="round" />
        </>
    ),
    'paper-plane': () => (
        <>
            <Path d="M1 8.5L15 3 9.5 14 7.5 9.8z" fill="#f8fafc" stroke="#64748b" strokeWidth={0.7} strokeLinejoin="round" />
            <Path d="M7.5 9.8L15 3" stroke="#94a3b8" strokeWidth={0.6} />
        </>
    ),
    pizza: () => (
        <>
            <Path d="M2.5 3.5Q8 1 13.5 3.5L8 15z" fill="#fbbf24" stroke="#b45309" strokeWidth={0.7} strokeLinejoin="round" />
            <Path d="M2.5 3.5Q8 1 13.5 3.5" stroke="#d97706" strokeWidth={1.6} fill="none" strokeLinecap="round" />
            <Circle cx={7} cy={5.5} r={1.1} fill="#dc2626" />
            <Circle cx={9.6} cy={7.6} r={1} fill="#dc2626" />
            <Circle cx={7.8} cy={10.2} r={0.9} fill="#dc2626" />
        </>
    ),
    basketball: () => (
        <>
            <Circle cx={8} cy={8} r={7} fill="#ea580c" stroke="#7c2d12" strokeWidth={0.7} />
            <Path d="M1 8h14M8 1v14M3 3c2.5 2.5 2.5 7.5 0 10M13 3c-2.5 2.5-2.5 7.5 0 10" stroke="#7c2d12" strokeWidth={0.7} fill="none" />
        </>
    ),
    bin: () => (
        <>
            <Path d="M2.5 3h11l-1.5 12h-8z" fill="#9ca3af" stroke="#4b5563" />
            <Path d="M5.5 5l.6 8M8 5v8M10.5 5l-.6 8" stroke="#6b7280" strokeWidth={0.6} />
        </>
    ),
}

export function PropIcon({ prop, size }: { prop: HqThing; size: number }) {
    const Art = PROP_ART[prop]
    return (
        <Svg width={size} height={size} viewBox="0 0 16 16" pointerEvents="none">
            <Art />
        </Svg>
    )
}

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What scenes move that is not part of the set's art (docs/crew-cubed/crew-hq.md, "The set"): the hand
// props as one sprite sheet (bubbles are emoji, drawn by the driver), the extras (the courier, the golf ball, the elevator
// car) and the still folder on a desk. All hidden from screen readers. The first cut's props only.

import type { HqProp } from '@rerun/contracts'

export const propSymbol = (prop: HqProp) => `hq-prop-${prop}`


export function PropSprites() {
    return (
        <svg className="hq-sprites" width="0" height="0" aria-hidden="true" focusable="false">
            <defs>
                <symbol id={propSymbol('mug')} viewBox="0 0 16 16">
                    <path d="M3 5h8v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#f8fafc" stroke="#475569" />
                    <path d="M11 7h1.5a1.5 1.5 0 0 1 0 3H11" fill="none" stroke="#475569" />
                    <path d="M5 3.5c0-1 1-1 1-2M8 3.5c0-1 1-1 1-2" stroke="#94a3b8" fill="none" />
                </symbol>
                <symbol id={propSymbol('folder')} viewBox="0 0 16 16">
                    <path d="M1 4h5l1.5 1.5H15V14H1z" fill="#f2b84b" stroke="#a16207" />
                    <rect x="3" y="7" width="9" height="1.2" fill="#fff8e1" />
                </symbol>
                <symbol id={propSymbol('sticky-note')} viewBox="0 0 16 16">
                    <path d="M2 2h12v9l-3 3H2z" fill="#fde047" stroke="#ca8a04" />
                    <path d="M4 6h7M4 8.5h5" stroke="#a16207" strokeWidth="0.8" />
                </symbol>
                <symbol id={propSymbol('golf-club')} viewBox="0 0 16 16">
                    <path d="M4 1l7 12" stroke="#334155" strokeWidth="1.4" strokeLinecap="round" />
                    <path d="M10 12.5h4v2h-5z" fill="#94a3b8" />
                </symbol>
                <symbol id={propSymbol('ball')} viewBox="0 0 16 16">
                    <circle cx="8" cy="8" r="6.5" fill="#fff" stroke="#94a3b8" />
                </symbol>
                <symbol id={propSymbol('cigar')} viewBox="0 0 16 16">
                    <rect x="2" y="7" width="10" height="3" rx="1.5" fill="#7c4a24" />
                    <rect x="12" y="7" width="2" height="3" fill="#f97316" />
                    <path d="M14 6c1-1 0-2 1-3" stroke="#cbd5e1" fill="none" />
                </symbol>
                <symbol id={propSymbol('can')} viewBox="0 0 16 16">
                    <rect x="4" y="2" width="8" height="12" rx="2" fill="#dc2626" />
                    <rect x="4" y="6" width="8" height="3" fill="#fff" opacity="0.8" />
                </symbol>
                <symbol id={propSymbol('dumbbell')} viewBox="0 0 16 16">
                    <rect x="4" y="7" width="8" height="2" rx="1" fill="#9ca3af" />
                    <rect x="1.5" y="4.5" width="3" height="7" rx="1" fill="#1f2937" />
                    <rect x="11.5" y="4.5" width="3" height="7" rx="1" fill="#1f2937" />
                    <rect x="2.2" y="5.2" width="1.2" height="5.6" rx=".6" fill="#d4a24c" />
                    <rect x="12.6" y="5.2" width="1.2" height="5.6" rx=".6" fill="#d4a24c" />
                </symbol>
            </defs>
        </svg>
    )
}

// The extras start hidden at the plane's corner; the driver places and moves them.
export function Extras() {
    return (
        <>
            <div className="hq-car" data-extra="car" aria-hidden="true" />
            <div className="hq-extra hq-courier" data-extra="courier" aria-hidden="true">
                <span className="hq-limb hq-leg hq-leg-l" />
                <span className="hq-limb hq-leg hq-leg-r" />
                <span className="hq-torso">
                    <span className="hq-limb hq-arm hq-arm-l" />
                    <span className="hq-body hq-body-plain" />
                    <span className="hq-courier-cap" />
                    <span className="hq-limb hq-arm hq-arm-r" />
                    <svg className="hq-slot hq-slot-hand" data-slot="hand" data-empty="">
                        <use />
                    </svg>
                </span>
            </div>
            <div className="hq-extra hq-ball" data-extra="ball" aria-hidden="true">
                <svg width="8" height="8">
                    <use href={`#${propSymbol('ball')}`} />
                </svg>
            </div>
        </>
    )
}

export function DeskFolder() {
    return (
        <svg className="hq-desk-folder" aria-hidden="true">
            <use href={`#${propSymbol('folder')}`} />
        </svg>
    )
}

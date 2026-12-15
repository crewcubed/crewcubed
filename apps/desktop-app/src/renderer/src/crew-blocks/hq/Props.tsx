// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What scenes move that is not part of the set's art (docs/crew-cubed/crew-hq.md, "The set"): the hand
// props as one sprite sheet (bubbles are emoji, drawn by the driver), the extras (the courier and the
// delivery person, the balls, the bin, the elevator car) and the still things on a desk. All hidden from
// screen readers.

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
                <symbol id={propSymbol('phone')} viewBox="0 0 16 16">
                    <rect x="4.5" y="1.5" width="7" height="13" rx="1.5" fill="#111827" />
                    <rect x="5.5" y="3" width="5" height="9" rx=".5" fill="#60a5fa" />
                </symbol>
                <symbol id={propSymbol('game-controller')} viewBox="0 0 16 16">
                    <path d="M3 5h10a2.5 2.5 0 0 1 2.4 3.2l-1 3.3a1.6 1.6 0 0 1-2.7.6L10 10H6l-1.7 2.1a1.6 1.6 0 0 1-2.7-.6l-1-3.3A2.5 2.5 0 0 1 3 5z" fill="#1f2937" />
                    <path d="M4 7.5h2.5M5.25 6.25v2.5" stroke="#e5e7eb" strokeWidth=".9" />
                    <circle cx="11" cy="7" r=".8" fill="#ef4444" />
                    <circle cx="12.4" cy="8.4" r=".8" fill="#22c55e" />
                </symbol>
                <symbol id={propSymbol('rubber-duck')} viewBox="0 0 16 16">
                    <path d="M2 10c0-2 2-3 4-2.5C6 5 7.5 3 9.5 3S13 4.5 13 6.5c0 1-.6 1.7-1 2 1.5.5 2.5 1.6 2.5 3 0 1.5-2.5 2.5-6 2.5S2 13 2 10z" fill="#facc15" stroke="#ca8a04" strokeWidth=".6" />
                    <path d="M13 5.8l2.5.7-2.4.9z" fill="#f97316" />
                    <circle cx="10.6" cy="5.4" r=".7" fill="#111827" />
                </symbol>
                <symbol id={propSymbol('paper-ball')} viewBox="0 0 16 16">
                    <circle cx="8" cy="8" r="6" fill="#f8fafc" stroke="#94a3b8" />
                    <path d="M4 7l3 2 2-3 3 3M5 11l3-1 2 2" stroke="#cbd5e1" fill="none" strokeWidth=".8" />
                </symbol>
                <symbol id={propSymbol('doughnut')} viewBox="0 0 16 16">
                    <circle cx="8" cy="8" r="6.5" fill="#d97706" />
                    <circle cx="8" cy="8" r="5.5" fill="#f472b6" />
                    <circle cx="8" cy="8" r="2" fill="#7c2d12" />
                    <path d="M5 5l1 .5M10 4.5l.5 1M11.5 9l-1 .3M5.5 10.5l.6-.8" stroke="#fef08a" strokeWidth=".8" strokeLinecap="round" />
                </symbol>
                <symbol id={propSymbol('delivery-box')} viewBox="0 0 16 16">
                    <rect x="1.5" y="4" width="13" height="10" rx="1" fill="#c08a52" stroke="#7c4a24" />
                    <path d="M1.5 7h13M7 4v3M9 4v3" stroke="#7c4a24" />
                </symbol>
                <symbol id={propSymbol('stapler')} viewBox="0 0 16 16">
                    <path d="M1.5 11h13v2.5h-13z" fill="#374151" />
                    <path d="M2 10.5L13 7.5l1 1.5-1 1.5H2z" fill="#dc2626" />
                </symbol>
                <symbol id={propSymbol('spider')} viewBox="0 0 16 16">
                    <path d="M8 8L2 4M8 8L1.5 8M8 8l-6 4M8 8l6-4M8 8h6.5M8 8l6 4" stroke="#111827" strokeWidth="1" />
                    <ellipse cx="8" cy="8.5" rx="3" ry="2.5" fill="#111827" />
                    <circle cx="7" cy="7.8" r=".5" fill="#ef4444" />
                    <circle cx="9" cy="7.8" r=".5" fill="#ef4444" />
                </symbol>
                <symbol id={propSymbol('envelope')} viewBox="0 0 16 16">
                    <rect x="1.5" y="4" width="13" height="9" rx="1" fill="#f8fafc" stroke="#64748b" />
                    <path d="M1.5 4.5L8 9l6.5-4.5" stroke="#64748b" fill="none" />
                </symbol>
                <symbol id={propSymbol('whoopee-cushion')} viewBox="0 0 16 16">
                    <path d="M2 10c0-3.5 2.8-5.5 6-5.5s6 2 6 5.5c0 2-2.7 3-6 3s-6-1-6-3z" fill="#ec4899" stroke="#9d174d" strokeWidth=".7" />
                    <path d="M7 13h2l.6 2h-3.2z" fill="#be185d" />
                    <path d="M5 8.5c1-1.2 2-1.6 3-1.6" stroke="#fbcfe8" strokeWidth=".8" fill="none" strokeLinecap="round" />
                </symbol>
                <symbol id={propSymbol('paper-plane')} viewBox="0 0 16 16">
                    <path d="M1 8.5L15 3 9.5 14 7.5 9.8z" fill="#f8fafc" stroke="#64748b" strokeWidth=".7" strokeLinejoin="round" />
                    <path d="M7.5 9.8L15 3" stroke="#94a3b8" strokeWidth=".6" />
                </symbol>
                <symbol id={propSymbol('pizza')} viewBox="0 0 16 16">
                    <path d="M2.5 3.5Q8 1 13.5 3.5L8 15z" fill="#fbbf24" stroke="#b45309" strokeWidth=".7" strokeLinejoin="round" />
                    <path d="M2.5 3.5Q8 1 13.5 3.5" stroke="#d97706" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                    <circle cx="7" cy="5.5" r="1.1" fill="#dc2626" />
                    <circle cx="9.6" cy="7.6" r="1" fill="#dc2626" />
                    <circle cx="7.8" cy="10.2" r=".9" fill="#dc2626" />
                </symbol>
                <symbol id="hq-prop-basketball" viewBox="0 0 16 16">
                    <circle cx="8" cy="8" r="7" fill="#ea580c" stroke="#7c2d12" strokeWidth=".7" />
                    <path d="M1 8h14M8 1v14M3 3c2.5 2.5 2.5 7.5 0 10M13 3c-2.5 2.5-2.5 7.5 0 10" stroke="#7c2d12" strokeWidth=".7" fill="none" />
                </symbol>
                <symbol id="hq-prop-bin" viewBox="0 0 16 16">
                    <path d="M2.5 3h11l-1.5 12h-8z" fill="#9ca3af" stroke="#4b5563" />
                    <path d="M5.5 5l.6 8M8 5v8M10.5 5l-.6 8" stroke="#6b7280" strokeWidth=".6" />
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
            <div className="hq-extra hq-courier hq-delivery" data-extra="delivery" aria-hidden="true">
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
            <Thing extra="ball" symbol={propSymbol('ball')} size={8} />
            <Thing extra="basketball" symbol="hq-prop-basketball" size={12} />
            <Thing extra="paper" symbol={propSymbol('paper-ball')} size={8} />
            <Thing extra="bin" symbol="hq-prop-bin" size={16} />
            <Thing extra="plane" symbol={propSymbol('paper-plane')} size={16} />
        </>
    )
}

function Thing({ extra, symbol, size }: { extra: string; symbol: string; size: number }) {
    return (
        <div className="hq-extra hq-thing" data-extra={extra} style={{ width: size, height: size }} aria-hidden="true">
            <svg width={size} height={size}>
                <use href={`#${symbol}`} />
            </svg>
        </div>
    )
}

export function DeskItem({ prop }: { prop: HqProp }) {
    return (
        <svg className="hq-desk-item" aria-hidden="true">
            <use href={`#${propSymbol(prop)}`} />
        </svg>
    )
}

export function DeskFolder() {
    return (
        <svg className="hq-desk-folder" aria-hidden="true">
            <use href={`#${propSymbol('folder')}`} />
        </svg>
    )
}

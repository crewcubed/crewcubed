// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One Crew Member as a style B character (docs/crew-cubed/crew-hq.md, "Characters"): the cube's own
// picture clipped to its body, its own arm and leg pictures (shaded shapes in its colour where it has
// none), in the still pose of its status, with the status icon. A button: beside the chat it opens the chat, otherwise the card.

import { memo, type CSSProperties } from 'react'
import { CUBE_HAND_REACH, cubeBodyDrop, cubeLimbBox, HQ_POSES, hqPoseFor, type CubeLimb, type HqLimbs, type HqStatus, type HqStatusMark } from '@rerun/contracts'
import type { HqFace } from './adapt'
import { Hat } from './season'

export const CHARACTER_SIZE = 50

type Props = { id: string; label: string; face: HqFace; status: HqStatus; x: number; y: number; back: boolean; onPick(id: string): void }

export const characterDomId = (id: string) => `hq-c-${id}`

// Angles from hanging down, positive forward: seen from the front, a limb swung forward only looks
// shorter, and past 90 degrees it points up. The driver sets the same transforms during a scene.
export const limbTransform = (angle: number) => `rotateX(${angle}deg)`
// Where the right hand shows, in % of the character from the top: the arm hangs from 42% and is 28%
// long, and rotateX only shortens it (past 90 degrees it points up). A held prop sits there.
export const handTop = (angle: number) => 42 + 28 * Math.cos((angle * Math.PI) / 180)
export const torsoTransform = (pose: HqLimbs) => `translateY(${pose.bodyDrop}%) rotateX(${pose.bodyTilt}deg)`
const share = (part: number) => `${part * 100}%`
function limb(angle: number, face: HqFace, name: CubeLimb): CSSProperties {
    const art = face.limbs?.[name]
    const transform = limbTransform(angle)
    if (!art) return { transform }
    const { left, top, width, height, pivotX, pivotY } = cubeLimbBox(name, face.body)
    return { transform, backgroundImage: `url("${art}")`, left: share(left), right: 'auto', top: share(top), width: share(width), height: share(height), transformOrigin: `${share(pivotX)} ${share(pivotY)}` }
}

// Where the driver shows a prop or a bubble: an empty sprite until a scene sets one.
const Slot = ({ name }: { name: 'hand' | 'back' }) => (
    <svg className={`hq-slot hq-slot-${name}`} data-slot={name} aria-hidden="true" data-empty="">
        <use />
    </svg>
)

function Mark({ mark }: { mark: HqStatusMark }) {
    if (!mark) return null
    return (
        <span className={`hq-mark hq-mark-${mark}`} aria-hidden="true">
            {mark === 'hand' ? (
                <svg viewBox="0 0 16 16" width="12" height="12"><path d="M5 8V3.5a1 1 0 0 1 2 0V7V2.5a1 1 0 0 1 2 0V7V3a1 1 0 0 1 2 0v5.5V5.5a1 1 0 0 1 2 0V10a5 5 0 0 1-5 5c-2 0-3-.8-4.2-2.3L2.3 10.4a1 1 0 0 1 1.5-1.3z" fill="currentColor" /></svg>
            ) : mark === 'warning' ? (
                <svg viewBox="0 0 16 16" width="12" height="12"><path d="M8 1.5 15 14H1z" fill="currentColor" /><path d="M8 6v4M8 11.6v.8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></svg>
            ) : (
                <svg viewBox="0 0 16 16" width="12" height="12"><path d="M3 4h5L3 10h5M9 7h4l-4 5h4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinejoin="round" /></svg>
            )}
        </span>
    )
}

function Body({ face }: { face: HqFace }) {
    if (face.kind === 'plain') return <span className="hq-body hq-body-plain" />
    if (face.whole) return <img className="hq-body hq-body-whole" src={face.picture ?? undefined} alt="" draggable={false} />
    const { l, r, t, b = 77 } = face.body
    const clip = face.kind === 'cube' ? { clipPath: `inset(${t}% ${r + 1}% ${100 - b}% ${l + 1}% round 12%)`, transform: `translateY(${cubeBodyDrop(face.body)}%)` } : undefined
    return <img className={`hq-body hq-body-${face.kind}`} src={face.picture ?? undefined} alt="" draggable={false} style={clip} />
}

function CharacterView({ id, label, face, status, x, y, back, onPick }: Props) {
    const look = hqPoseFor(status)
    const pose = HQ_POSES[look.pose]
    const art = face.limbs ? 'has-art' : ''
    const style = {
        left: x - CHARACTER_SIZE / 2,
        top: y - CHARACTER_SIZE,
        zIndex: back ? 1 : 3,
        '--hq-colour': face.colour,
        '--hq-arm-l': `${face.body.l - 4}%`,
        '--hq-arm-r': `${face.body.r - 4 - (face.limbs ? CUBE_HAND_REACH : 0)}%`,
    } as CSSProperties
    const leftArm = <span className={`hq-limb hq-arm hq-arm-l ${art}`} style={limb(pose.leftArm, face, 'armL')} />
    const rightArm = <span className={`hq-limb hq-arm hq-arm-r ${art}`} style={limb(pose.rightArm, face, 'armR')} />
    return (
        <button type="button" id={characterDomId(id)} className={`hq-character ${back ? 'is-back' : ''} ${look.greyed ? 'is-greyed' : ''}`} data-agent={id} data-status={status} data-rest-z={back ? 1 : 3} aria-label={label} title={label} style={style} onClick={() => onPick(id)}>
            <span className={`hq-limb hq-leg hq-leg-l ${art}`} style={limb(pose.leftLeg, face, 'legL')} />
            <span className={`hq-limb hq-leg hq-leg-r ${art}`} style={limb(pose.rightLeg, face, 'legR')} />
            <span className="hq-torso" style={{ transform: torsoTransform(pose) }}>
                {face.limbs ? rightArm : leftArm}
                <Body face={face} />
                {!face.whole && <Hat body={{ ...face.body, t: face.body.t + cubeBodyDrop(face.body) }} plain={face.kind !== 'cube'} />}
                <Slot name="back" />
                {face.limbs ? leftArm : rightArm}
                <Slot name="hand" />
            </span>
            <span className="hq-bubble" data-slot="bubble" aria-hidden="true" data-empty="" />
            {look.drawing === 'smoke-puff' && <span className="hq-drawing hq-smoke" aria-hidden="true" />}
            {look.drawing === 'zzz' && <span className="hq-drawing hq-zzz" aria-hidden="true">Zzz</span>}
            <Mark mark={look.mark} />
        </button>
    )
}

export const Character = memo(CharacterView)

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The language scenes are written in (docs/crew-cubed/crew-hq.md, "Scenes"): who takes part, where they
// go, and the steps of each part, as data. The planner (crew-cubed-hq-scenes.ts) turns a scene and its
// cast into a plan. No step shows words, a task or a message.

import type { HqBubble } from './crew-cubed-hq-emoji.js'
import type { HqPose, HqProp } from './crew-cubed-hq-poses.js'
import type { HqActivity, HqCoreSpot } from './crew-cubed-hq-set.js'

export type HqSceneId =
    | 'desk-chat'
    | 'coffee'
    | 'sticky-note'
    | 'chief-putt'
    | 'chief-lift'
    | 'chief-balcony'
    | 'conference'
    | 'handoff'
    | 'handoff-courier'
    | 'phone-laugh'
    | 'stretch'
    | 'phone-call'
    | 'high-five'
    | 'coffee-queue'
    | 'water-cooler'
    | 'snack-raid'
    | 'couch-nap'
    | 'paper-ball'
    | 'rubber-duck'
    | 'doughnut-run'
    | 'stapler'
    | 'spider'
    | 'mail-run'
    | 'coffee-cart'
    | 'delivery'
    | 'chief-hoop'
    | 'chief-bag'
    | 'chief-tv'
    | 'chief-games'
    | 'new-hire'
    | 'chief-walkabout'
    | 'dance-off'
    | 'whoopee-cushion'
    | 'paper-plane'
    | 'heads-up'
    | 'unblocked'
    | 'stint-stretch'
    | 'lunch-pizza'
    | 'chief-disco'
    | 'fidget'
    | 'upstairs-delivery'
    | 'butler-upstairs'
    | 'wrong-door'
    | 'landing-gossip'
    | 'landing-race'
    | 'tv-night'
    | 'remote-fight'
    | 'tea-thief'
    | 'pillow-fight'
    | 'white-glove'
    | 'butler-tea'
    | 'duster-duel'

// Extras are characters and things that are not Crew Members: the courier and the delivery person, the
// balls, the bin by a desk. Each is one element per app, so two plans never use the same extra at once.
export const HQ_EXTRAS = ['courier', 'delivery', 'ball', 'basketball', 'paper', 'bin', 'plane'] as const
export type HqExtra = (typeof HQ_EXTRAS)[number]
export type HqRole = 'a' | 'b' | 'chief' | 'guest-1' | 'guest-2' | HqExtra

export const hqIsExtra = (role: HqRole): role is HqExtra => (HQ_EXTRAS as readonly string[]).includes(role)

// `dx` moves the point along the floor, `dy` lifts it above the floor (a ball in the air). `desk`: the
// seat of that role's desk; `where`: the breakroom of the actor's own floor, Chief's Office, the lobby or
// the family's floor of a home.
type Offset = { dx?: number; dy?: number }
export type HqTarget =
    | ({ at: 'home' } & Offset)
    | ({ at: 'visitor'; of: HqRole } & Offset)
    | ({ at: 'desk'; of: HqRole } & Offset)
    | ({ at: 'spot'; kind: HqActivity | HqCoreSpot; where: 'breakroom' | 'chiefs-office' | 'lobby' | 'family'; index?: number } & Offset)

// One bubble, or a few for the seeded pick to choose from.
export type HqBubbles = HqBubble | readonly HqBubble[]

export type HqSceneStep =
    | { do: 'walk'; to: HqTarget }
    // Straight through the air (a thrown ball), on an arc `arc` units high; no walkway, no elevator.
    | { do: 'fly'; to: HqTarget; ms: number; arc: number }
    | { do: 'appear'; at: HqTarget }
    | { do: 'vanish' }
    // Out of sight for `ms` (through a door), then back where it stood.
    | { do: 'inside'; ms: number }
    | { do: 'pose'; pose: HqPose; ms: number; swings?: number; bubble?: HqBubbles }
    | { do: 'emote'; bubble: HqBubbles; ms: number }
    | { do: 'wait'; ms: number; jitter?: boolean }
    | { do: 'prop'; where: 'hand' | 'back'; prop: HqProp | readonly HqProp[] | null; on?: HqRole }
    | { do: 'give'; prop: HqProp; to: HqRole }
    | { do: 'desk-folder'; of: HqRole }
    // A still prop on a desk (a rubber duck, a fake spider) until that desk's Crew Member is back at rest.
    | { do: 'desk-item'; of: HqRole; prop: HqProp | null }
    // Swings a piece of the set that hangs (the punching bag) while the part goes on.
    | { do: 'jolt'; kind: HqActivity; ms: number; swings: number }
    | { do: 'signal'; cue: string }
    | { do: 'await'; cue: string }
    // How a throw or a putt goes: one of `of`, picked once per plan for `key`, so every part that names
    // the same key (the ball, the thrower, the one watching) plays the same outcome.
    | { do: 'outcome'; key: string; of: readonly (readonly HqSceneStep[])[] }

// Bystanders: idle Crew Members at desks in the room of `near` who are not in the scene react with their
// own bubbles from their seats (after `cue`, when given), as long as the cap allows.
export type HqChime = { near: HqRole; cue?: string; bubbles: readonly HqBubble[] }

// `kind`: who is cast. `floor`: a and b, idle, on one floor. `solo`: a, idle. `chief`: Chief, idle, with
// guests from anywhere. `event`: cast by the event itself. `hours`: an ambient scene plays only from the
// first local hour up to (not including) the second, wrapping past midnight ([22, 2]). `rarity`: when its
// turn comes, it plays this share of the time (0.2: one time in five). `home`: plays in a home only.
export type HqScene = { id: HqSceneId; ambient: boolean; kind: 'floor' | 'solo' | 'chief' | 'event'; guests: { min: number; max: number }; chime?: HqChime; hours?: readonly [number, number]; rarity?: number; home?: boolean; parts: Partial<Record<HqRole, readonly HqSceneStep[]>> }

export const home = (dx = 0): HqTarget => ({ at: 'home', dx })
export const visitorOf = (of: HqRole, dx = 0): HqTarget => ({ at: 'visitor', of, dx })
export const deskOf = (of: HqRole, dx = 0, dy = 0): HqTarget => ({ at: 'desk', of, dx, dy })
export const office = (kind: HqActivity, index = 0, dx = 0, dy = 0): HqTarget => ({ at: 'spot', kind, where: 'chiefs-office', index, dx, dy })
export const breakroom = (kind: HqActivity, dx = 0): HqTarget => ({ at: 'spot', kind, where: 'breakroom', dx })
export const upstairs = (index = 0, dx = 0): HqTarget => ({ at: 'spot', kind: 'family-door', where: 'family', index, dx })
export const bedAt = (index: number, dx = 0): HqTarget => ({ at: 'spot', kind: 'bed', where: 'lobby', index, dx })
export const inside = (ms: number): HqSceneStep => ({ do: 'inside', ms })
export const lobby = (kind: HqActivity | HqCoreSpot, dx = 0): HqTarget => ({ at: 'spot', kind, where: 'lobby', dx })
export const walk = (to: HqTarget): HqSceneStep => ({ do: 'walk', to })
export const fly = (to: HqTarget, ms: number, arc = 0): HqSceneStep => ({ do: 'fly', to, ms, arc })
export const appear = (at: HqTarget): HqSceneStep => ({ do: 'appear', at })
export const vanish: HqSceneStep = { do: 'vanish' }
export const pose = (name: HqPose, ms: number, extra: { swings?: number; bubble?: HqBubbles } = {}): HqSceneStep => ({ do: 'pose', pose: name, ms, ...extra })
export const emote = (bubble: HqBubbles, ms = 1100): HqSceneStep => ({ do: 'emote', bubble, ms })
export const pause = (ms: number): HqSceneStep => ({ do: 'wait', ms })
// A back-and-forth of `beats` bubbles between two actors: each side shows its bubble on its own beats and
// waits through the other's, the waits shorter than a bubble so the two overlap, every time jittered by
// the seeded pick. `first`: whether this side opens.
export const banter = (beats: number, mine: HqBubbles, first: boolean): HqSceneStep[] =>
    Array.from({ length: beats }, (_, beat): HqSceneStep => ((beat % 2 === 0) === first ? emote(mine) : { do: 'wait', ms: 650, jitter: true }))
export const signal = (cue: string): HqSceneStep => ({ do: 'signal', cue })
export const wait = (cue: string): HqSceneStep => ({ do: 'await', cue })
export const hold = (prop: HqProp | readonly HqProp[] | null, on?: HqRole): HqSceneStep => ({ do: 'prop', where: 'hand', prop, on })
export const give = (prop: HqProp, to: HqRole): HqSceneStep => ({ do: 'give', prop, to })
export const deskItem = (of: HqRole, prop: HqProp | null): HqSceneStep => ({ do: 'desk-item', of, prop })
export const outcome = (key: string, ...of: (readonly HqSceneStep[])[]): HqSceneStep => ({ do: 'outcome', key, of })

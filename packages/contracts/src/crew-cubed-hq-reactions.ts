// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// Live reactions (docs/crew-cubed/crew-hq.md, "Live reactions"): scenes the director plays when a real
// status changes, never in the ambient rotation. A heads-up and an unblock have no part of their own:
// the idle neighbours of the Crew Member whose status changed react from their seats (the bystander
// steps of hqWithChimers), and the plan ends when that status moves on. A stretch after a stint is one
// Crew Member standing up after a long run of work; it never cheers, since idle does not mean finished.

import type { HqBubble } from './crew-cubed-hq-emoji.js'
import { emote, hold, outcome, pose, type HqScene, type HqSceneId } from './crew-cubed-hq-script.js'

export type HqReactionId = 'heads-up' | 'unblocked'

const reaction = (id: HqReactionId, bubbles: readonly HqBubble[]): HqScene => ({
    id,
    ambient: false,
    kind: 'event',
    guests: { min: 0, max: 0 },
    chime: { near: 'a', bubbles },
    parts: {},
})

export const HQ_REACTION_SCENES: Partial<Record<HqSceneId, HqScene>> = {
    // A Crew Member began waiting on the customer: its neighbours look over.
    'heads-up': reaction('heads-up', ['sneaky', 'exclaim', 'question']),
    // A Crew Member that was waiting went back to work (the customer unblocked it): a thumbs up.
    unblocked: reaction('unblocked', ['thumbs-up', 'wave', 'check']),
    // Up after a long stint of work: stand, stretch, a phew, maybe a coffee, sit back down.
    'stint-stretch': {
        id: 'stint-stretch',
        ambient: false,
        kind: 'solo',
        guests: { min: 0, max: 0 },
        parts: { a: [pose('stand', 300), pose('stretch', 1800, { swings: 2 }), emote('sweat', 1000), pose('stand', 500, { bubble: ['coffee', 'sweat'] }), pose('stretch', 900, { swings: 1 }), pose('sit-idle', 200)] },
    },
    // A busy Crew Member fidgets at its desk without stopping work: one of four, picked per plan. It says
    // nothing about the work itself, and ends the moment the Crew Member stops working.
    fidget: {
        id: 'fidget',
        ambient: false,
        kind: 'event',
        guests: { min: 0, max: 0 },
        parts: {
            a: [
                outcome(
                    'fidget',
                    [pose('sit-lean', 1800, { swings: 6 }), pose('sit-typing', 300)],
                    [hold('mug'), pose('sit-sip', 1400, { bubble: 'coffee' }), hold(null), pose('sit-typing', 300)],
                    [pose('sit-think', 1500, { swings: 2, bubble: ['idea', 'thinking'] }), pose('sit-typing', 300)],
                    [pose('sit-shrug', 500), pose('sit-typing', 250), pose('sit-shrug', 500), pose('sit-typing', 300)],
                ),
            ],
        },
    },
}

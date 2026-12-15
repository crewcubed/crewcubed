// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The third cut of the scene library (docs/crew-cubed/crew-hq.md, "Scenes", acts of 2026-12-15): Chief's
// walkabout, a dance-off, the whoopee cushion and a paper airplane. Written in the language of
// crew-cubed-hq-script.ts; every Crew Member who takes part is idle; no scene shows words, a task or a
// message.

import {
    appear,
    banter,
    breakroom,
    deskItem,
    deskOf,
    emote,
    fly,
    hold,
    home,
    outcome,
    pause,
    pose,
    signal,
    vanish,
    visitorOf,
    wait,
    walk,
    type HqBubbles,
    type HqScene,
    type HqSceneId,
    type HqSceneStep,
} from './crew-cubed-hq-script.js'
import { give, office } from './crew-cubed-hq-script.js'

// A few beats of dancing: the two dance poses swapped, quick, the first beat with its bubble.
const DANCE_BEAT_MS = 280
const dance = (beats: number, bubble: HqBubbles): HqSceneStep[] =>
    Array.from({ length: beats * 2 }, (_, beat) => pose(beat % 2 === 0 ? 'dance-a' : 'dance-b', DANCE_BEAT_MS, beat === 0 && bubble ? { bubble } : {}))

// The paper airplane: from beside the thrower's head, across to the other desk. It bonks the owner on the
// head or lands on the desk; either way it is picked up.
const PLANE_MS = 1300
const PLANE_ARC = 46

export const HQ_ACTS_SCENES: Partial<Record<HqSceneId, HqScene>> = {
    // Chief rides down to a Crew Member's desk, they bump fists and talk, and he rides back up. The guest
    // stays at its own desk.
    'chief-walkabout': {
        id: 'chief-walkabout',
        ambient: true,
        kind: 'chief',
        guests: { min: 1, max: 1 },
        chime: { near: 'guest-1', cue: 'arrived', bubbles: ['shocked', 'sneaky', 'wave'] },
        parts: {
            chief: [walk(visitorOf('guest-1')), signal('arrived'), pose('wave', 800, { swings: 2, bubble: 'wave' }), wait('up'), pose('show', 700, { bubble: ['fist-bump', 'high-five'] }), ...banter(4, ['idea', 'laugh', 'thumbs-up', 'chart-up'], false), emote(['wave', 'sparkles'], 800), walk(home())],
            'guest-1': [wait('arrived'), pose('stand', 500, { bubble: ['shocked', 'wave'] }), signal('up'), pose('show', 700, { bubble: 'fist-bump' }), ...banter(4, ['laugh', 'heart', 'thumbs-up', 'sweat'], true), pose('stand', 400), pose('sit-idle', 200)],
        },
    },
    // Two trade moves in the breakroom; one of them is judged the winner by the seeded pick.
    'dance-off': {
        id: 'dance-off',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        chime: { near: 'a', cue: 'b-done', bubbles: ['clap', 'fire', 'laugh', 'dancer'] },
        parts: {
            a: [walk(breakroom('water-cooler', -12)), signal('a-in'), wait('b-in'), emote('music', 800), ...dance(4, ['dancer', 'music', 'fire']), signal('a-done'), wait('b-done'), outcome('dance', [pose('celebrate', 1000, { bubble: ['trophy', 'dancer'] })], [pose('groan', 900, { bubble: ['facepalm', 'sweat'] }), emote('clap', 800)]), walk(home())],
            b: [walk(breakroom('snack-table', 4)), signal('b-in'), wait('a-in'), pose('stand', 900, { bubble: ['eye-roll', 'prank-grin', 'sneaky'] }), wait('a-done'), ...dance(4, ['fire', 'dancer', 'mind-blown']), signal('b-done'), outcome('dance', [pose('groan', 900, { bubble: ['steam', 'facepalm'] }), emote('clap', 800)], [pose('celebrate', 1000, { bubble: ['trophy', 'dancer'] })]), walk(home())],
        },
    },
    // A cushion left on a chair while its owner is at the water cooler; it sits, jumps, and leaves the
    // cushion on the prankster's desk in return.
    'whoopee-cushion': {
        id: 'whoopee-cushion',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        chime: { near: 'b', cue: 'popped', bubbles: ['laugh', 'smoke', 'shocked', 'prank-grin'] },
        parts: {
            b: [pose('stand', 300), walk(breakroom('water-cooler')), signal('left'), hold('mug'), pose('sip', 2400), hold(null), wait('set'), walk(home()), pose('sit-idle', 250), signal('popped'), pose('jump', 700, { bubble: 'smoke' }), emote(['shocked', 'steam'], 900), pose('stand', 300), pose('carry', 400), deskItem('b', null), hold('whoopee-cushion'), walk(visitorOf('a')), pose('carry', 400), hold(null), deskItem('a', 'whoopee-cushion'), signal('returned'), emote('eye-roll', 800), walk(home())],
            a: [wait('left'), hold('whoopee-cushion'), walk(visitorOf('b')), emote('sneaky', 700), pose('carry', 500), hold(null), deskItem('b', 'whoopee-cushion'), walk(home()), pose('sit-idle', 200, { bubble: 'innocent' }), signal('set'), wait('popped'), pause(300), pose('laugh', 1400, { swings: 3, bubble: ['laugh', 'prank-grin'] }), wait('returned'), emote(['innocent', 'sweat'], 900), pose('carry', 400), deskItem('a', null), pose('sit-idle', 200)],
        },
    },
    // A paper airplane across the room: it bonks the other on the head or lands on its desk, and is
    // picked up.
    'paper-plane': {
        id: 'paper-plane',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        chime: { near: 'b', cue: 'landed', bubbles: ['laugh', 'sneaky', 'clap'] },
        parts: {
            a: [pose('stand', 300), pose('carry', 900, { bubble: ['note', 'sneaky'] }), hold('paper-plane'), pose('throw', 450), hold(null), signal('thrown'), pose('stand', 300), wait('landed'), outcome('plane', [pose('laugh', 1300, { swings: 3, bubble: ['laugh', 'prank-grin'] })], [emote(['sneaky', 'innocent'], 900)]), pose('sit-idle', 200)],
            plane: [wait('thrown'), appear(deskOf('a', 10, 44)), fly(deskOf('b', 0, 30), PLANE_MS, PLANE_ARC), outcome('plane', [fly(deskOf('b', 20, 0), 360, 10)], [fly(deskOf('b', -14, 18), 240, 4)]), signal('landed'), wait('picked'), vanish],
            b: [wait('landed'), outcome('plane', [pose('jump', 600, { bubble: 'shocked' }), emote(['steam', 'eye-roll'], 900)], [pose('sit-idle', 400, { bubble: 'question' })]), pose('stand', 300), pose('carry', 500), signal('picked'), emote(['laugh', 'note'], 900), pose('sit-idle', 200)],
        },
    },
    // Lunchtime only (12 to 14): a slice of pizza brought over from the snack table and shared.
    'lunch-pizza': {
        id: 'lunch-pizza',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        hours: [12, 14],
        chime: { near: 'b', cue: 'given', bubbles: ['pizza', 'heart', 'sneaky'] },
        parts: {
            a: [walk(breakroom('snack-table')), pose('carry', 900, { bubble: 'pizza' }), hold('pizza'), walk(visitorOf('b')), signal('arrived'), wait('stood'), give('pizza', 'b'), signal('given'), ...banter(3, ['pizza', 'laugh', 'heart'], false), walk(home())],
            b: [wait('arrived'), pose('stand', 300, { bubble: ['shocked', 'heart'] }), signal('stood'), wait('given'), pose('sip', 1800, { bubble: ['pizza', 'heart'] }), ...banter(3, ['thumbs-up', 'pizza', 'laugh'], true), pose('stand', 300), pose('sit-idle', 200)],
        },
    },
    // Rare (one time in five when its turn comes): Chief puts the music on in his TV room and dances;
    // up to two guests ride up and join in.
    'chief-disco': {
        id: 'chief-disco',
        ambient: true,
        kind: 'chief',
        guests: { min: 0, max: 2 },
        rarity: 0.2,
        parts: {
            chief: [walk(office('tv-couch', 0, 0)), emote('music', 900), ...dance(6, ['dancer', 'music']), emote(['fire', 'sparkles'], 800), ...dance(4, 'music'), pose('celebrate', 900, { bubble: ['dancer', 'sparkles'] }), walk(home())],
            'guest-1': [walk(office('tv-couch', 1, 0)), pose('stand', 600, { bubble: ['shocked', 'music'] }), ...dance(8, ['dancer', 'fire']), emote(['laugh', 'clap'], 900), walk(home())],
            'guest-2': [walk(office('tv-couch', 2, 0)), pose('stand', 900, { bubble: ['mind-blown', 'laugh'] }), ...dance(6, ['dancer', 'music']), emote(['clap', 'laugh'], 900), walk(home())],
        },
    },
}

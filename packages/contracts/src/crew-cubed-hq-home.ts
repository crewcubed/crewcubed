// [CREW-CUBED] Home Base. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The life of a home (Jason, 2026-12-28). The family lives on the top floor and is never seen: its landing
// is a row of closed doors the crew goes in and out of with messages, packages, food and drinks, and where
// it gossips and fools around. Downstairs the Home Crew has its own fun: the television of its living room in
// the basement (which has no door out: nobody leaves), the tea room's cakes, a pillow fight in the quarters,
// Butler's white glove. These scenes play in a home only.

import type { HqProp } from './crew-cubed-hq-poses.js'
import { banter, bedAt, breakroom, emote, hold, home, inside, lobby, outcome, pause, pose, signal, upstairs, visitorOf, wait, walk, fly, type HqScene, type HqSceneId, type HqSceneStep } from './crew-cubed-hq-script.js'

const DOORS = [0, 1, 2, 3, 4, 5]
const CARRIED: readonly HqProp[] = ['envelope', 'delivery-box', 'pizza', 'doughnut', 'mug', 'folder']
const toADoor = (key: string, dx: number): HqSceneStep => outcome(key, ...DOORS.map((door) => [walk(upstairs(door, dx))]))
const sofa = (dx: number) => lobby('mail-desk', dx - 20)

type HomeScene = Pick<HqScene, 'kind' | 'guests' | 'parts'> & Partial<Pick<HqScene, 'chime' | 'hours' | 'rarity'>>
const scenes: Partial<Record<HqSceneId, HomeScene>> = {
    'upstairs-delivery': {
        kind: 'solo',
        guests: { min: 0, max: 0 },
        parts: { a: [pose('stand', 300), hold(CARRIED), toADoor('door', 0), pose('carry', 700), hold(null), inside(1800), pose('wave', 600), walk(home()), emote(['check', 'sparkles', 'thumbs-up'], 900)] },
    },
    'butler-upstairs': {
        kind: 'chief',
        guests: { min: 0, max: 0 },
        parts: { chief: [pose('stand', 300), hold(['envelope', 'mug', 'folder', 'phone']), toADoor('door', 0), pose('show', 700, { bubble: 'thinking' }), hold(null), inside(2600), emote(['check', 'grimace', 'sweat'], 800), walk(home()), emote(['sweat', 'steam'], 1000), pose('stretch', 900)] },
    },
    // In at one door and straight back out, then the right one.
    'wrong-door': {
        kind: 'solo',
        guests: { min: 0, max: 0 },
        parts: { a: [pose('stand', 300), hold(['envelope', 'delivery-box', 'pizza']), walk(upstairs(1)), pose('carry', 500), inside(450), pose('jump', 600, { bubble: ['shocked', 'grimace', 'skull'] }), walk(upstairs(2)), pose('show', 600, { bubble: 'thinking' }), hold(null), inside(1600), emote(['check', 'sweat'], 800), walk(home())] },
    },
    // Two listen at a door until it is about to open.
    'landing-gossip': {
        kind: 'floor',
        guests: { min: 0, max: 0 },
        parts: {
            a: [pose('stand', 300), walk(upstairs(2, -10)), signal('a-up'), pose('show', 900, { bubble: 'sneaky' }), wait('b-up'), ...banter(6, ['shocked', 'laugh', 'mind-blown', 'popcorn'], true), signal('caught'), pose('jump', 600, { bubble: 'exclaim' }), walk(home()), emote(['innocent', 'sweat'], 900)],
            b: [wait('a-up'), walk(upstairs(2, 14)), signal('b-up'), ...banter(6, ['question', 'shocked', 'laugh', 'eye-roll'], false), wait('caught'), pose('jump', 600, { bubble: 'shocked' }), walk(home()), emote(['innocent', 'laugh'], 900)],
        },
    },
    // A slide down the marble from the first door to the last.
    'landing-race': {
        kind: 'floor',
        guests: { min: 0, max: 0 },
        rarity: 0.5,
        parts: {
            a: [pose('stand', 300), walk(upstairs(0, -8)), signal('a-ready'), wait('b-ready'), emote('exclaim', 600), fly(upstairs(5, -8), 1300), signal('a-done'), outcome('winner', [pose('celebrate', 1200, { bubble: ['trophy', 'hundred'] })], [pose('groan', 1100, { bubble: ['facepalm', 'sweat'] })]), walk(home())],
            b: [wait('a-ready'), walk(upstairs(0, 8)), signal('b-ready'), pause(650), fly(upstairs(5, 8), 1300), wait('a-done'), outcome('winner', [pose('groan', 1100, { bubble: ['facepalm', 'eye-roll'] })], [pose('celebrate', 1200, { bubble: ['trophy', 'party'] })]), walk(home())],
        },
    },
    'tv-night': {
        kind: 'floor',
        guests: { min: 0, max: 0 },
        parts: {
            a: [pose('stand', 300), walk(sofa(-12)), signal('a-sat'), pose('lounge', 600), wait('b-sat'), ...banter(6, ['tv', 'laugh', 'popcorn', 'shocked'], true), pose('laugh', 1200, { swings: 3, bubble: 'laugh' }), walk(home())],
            b: [wait('a-sat'), walk(sofa(12)), signal('b-sat'), pose('lounge', 600), ...banter(6, ['popcorn', 'laugh', 'heart', 'mind-blown'], false), pose('laugh', 1200, { swings: 3, bubble: 'laugh' }), walk(home())],
        },
    },
    // One has the remote; the other takes it.
    'remote-fight': {
        kind: 'floor',
        guests: { min: 0, max: 0 },
        parts: {
            a: [pose('stand', 300), walk(sofa(-10)), hold('game-controller'), pose('game', 1200, { bubble: 'tv' }), signal('watching'), wait('grab'), hold(null), pose('groan', 700, { bubble: 'exclaim' }), ...banter(4, ['boxing', 'eye-roll', 'steam'], true), pose('laugh', 1000, { swings: 2, bubble: 'laugh' }), walk(home())],
            b: [wait('watching'), walk(sofa(10)), emote('sneaky', 600), signal('grab'), hold('game-controller'), ...banter(4, ['prank-grin', 'innocent', 'tv'], false), pose('game', 1000, { bubble: ['tv', 'popcorn'] }), hold(null), walk(home())],
        },
    },
    // A cake off the tea table, and a witness who takes one too.
    'tea-thief': {
        kind: 'floor',
        guests: { min: 0, max: 0 },
        parts: {
            a: [pose('stand', 300), walk(breakroom('snack-table', -8)), emote('sneaky', 700), hold('doughnut'), signal('took'), pose('sip', 900), wait('seen'), pose('jump', 600, { bubble: 'shocked' }), emote(['innocent', 'sweat'], 900), hold(null), walk(home())],
            b: [wait('took'), walk(breakroom('snack-table', 12)), signal('seen'), emote(['exclaim', 'eye-roll'], 800), pause(900), hold('doughnut'), emote(['prank-grin', 'laugh'], 900), pose('sip', 800), hold(null), walk(home())],
        },
    },
    'pillow-fight': {
        kind: 'floor',
        guests: { min: 0, max: 0 },
        rarity: 0.5,
        parts: {
            a: [pose('stand', 300), walk(bedAt(0, 8)), signal('a-there'), wait('b-there'), pose('throw', 600, { bubble: 'prank-grin' }), signal('hit-1'), wait('hit-2'), pose('jump', 500, { bubble: 'shocked' }), pose('throw', 600), signal('hit-3'), pose('laugh', 1200, { swings: 3, bubble: 'laugh' }), walk(home())],
            b: [wait('a-there'), walk(bedAt(1, 8)), signal('b-there'), wait('hit-1'), pose('jump', 500, { bubble: 'shocked' }), pose('throw', 600, { bubble: 'boxing' }), signal('hit-2'), wait('hit-3'), pose('groan', 700, { bubble: ['facepalm', 'laugh'] }), pose('laugh', 1000, { swings: 2, bubble: 'laugh' }), walk(home())],
        },
    },
    // Butler runs a white glove along someone's furniture.
    'white-glove': {
        kind: 'chief',
        guests: { min: 1, max: 1 },
        chime: { near: 'guest-1', cue: 'arrived', bubbles: ['sweat', 'sneaky', 'grimace'] },
        parts: {
            chief: [walk(visitorOf('guest-1')), signal('arrived'), pose('show', 900, { bubble: 'thinking' }), outcome('verdict', [emote(['check', 'thumbs-up', 'sparkles'], 900)], [emote(['facepalm', 'eye-roll'], 900)]), signal('judged'), walk(home())],
            'guest-1': [wait('arrived'), pose('stand', 500, { bubble: ['sweat', 'grimace'] }), wait('judged'), outcome('verdict', [pose('celebrate', 1000, { bubble: ['sparkles', 'hundred'] })], [pose('groan', 900, { bubble: 'sweat' }), pose('sit-typing', 900)]), pose('sit-idle', 200)],
        },
    },
    'butler-tea': {
        kind: 'chief',
        guests: { min: 0, max: 0 },
        parts: { chief: [pose('stand', 300), walk(breakroom('coffee-machine')), hold('mug'), pose('sip', 1600, { bubble: ['sparkles', 'coffee'] }), emote(['heart', 'check'], 800), hold(null), walk(home())] },
    },
    // A duel with feather dusters, lost with good grace.
    'duster-duel': {
        kind: 'floor',
        guests: { min: 0, max: 0 },
        chime: { near: 'b', cue: 'en-garde', bubbles: ['popcorn', 'laugh', 'shocked'] },
        parts: {
            a: [pose('stand', 300), walk(visitorOf('b')), signal('en-garde'), pose('punch', 500, { bubble: 'boxing' }), wait('parry'), pose('punch', 500), signal('lunge'), wait('yield'), pose('celebrate', 900, { bubble: ['trophy', 'laugh'] }), pose('show', 600, { bubble: 'fist-bump' }), walk(home())],
            b: [wait('en-garde'), pose('stand', 300, { bubble: 'exclaim' }), pose('punch', 500), signal('parry'), wait('lunge'), pose('jump', 500, { bubble: 'shocked' }), pose('groan', 600, { bubble: ['laugh', 'sweat'] }), signal('yield'), pose('show', 600, { bubble: 'fist-bump' }), pose('sit-idle', 200)],
        },
    },
}

export const HQ_HOME_SCENES = Object.fromEntries(Object.entries(scenes).map(([id, scene]) => [id, { ...scene, id, ambient: true, home: true }])) as Partial<Record<HqSceneId, HqScene>>

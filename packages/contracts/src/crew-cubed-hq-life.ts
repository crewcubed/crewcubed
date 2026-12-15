// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The second cut of the scene library (docs/crew-cubed/crew-hq.md, "Scenes", step 3b): desk life, the
// breakroom, pranks, the lobby, Chief's other games and the new hire's walk-in. Every Crew Member who
// takes part is idle; no scene shows words, a task or a message.

import {
    appear,
    banter,
    breakroom,
    deskItem,
    deskOf,
    emote,
    fly,
    give,
    hold,
    home,
    lobby,
    office,
    outcome,
    pause,
    pose,
    signal,
    vanish,
    visitorOf,
    wait,
    walk,
    type HqScene,
    type HqSceneId,
    type HqSceneStep,
} from './crew-cubed-hq-script.js'

const floorScene = (id: HqSceneId, parts: HqScene['parts'], chime?: HqScene['chime']): HqScene => ({ id, ambient: true, kind: 'floor', guests: { min: 0, max: 0 }, parts, chime })
const soloScene = (id: HqSceneId, parts: HqScene['parts'], chime?: HqScene['chime']): HqScene => ({ id, ambient: true, kind: 'solo', guests: { min: 0, max: 0 }, parts, chime })
const chiefScene = (id: HqSceneId, guests: HqScene['guests'], parts: HqScene['parts']): HqScene => ({ id, ambient: true, kind: 'chief', guests, parts })

// A ball thrown at the hoop: up to the rim, then through the net or off the rim. The hoop's rim is
// HOOP_RIM units over the floor, just left of the stand's middle.
const HOOP_RIM = 106
const HOOP_SHOOTER = -44
const shot = (n: number): HqSceneStep[] => [
    wait(`ready-${n}`),
    appear(office('hoop', 0, HOOP_SHOOTER + 6, 40)),
    wait(`shot-${n}`),
    fly(office('hoop', 0, -2, HOOP_RIM), 650, 34),
    outcome(`shot-${n}`, [fly(office('hoop', 0, -2, 0), 420)], [fly(office('hoop', 0, -2, 0), 420)], [fly(office('hoop', 0, 16, HOOP_RIM - 14), 260, 6), fly(office('hoop', 0, 44, 0), 480, 22)]),
    signal(`scored-${n}`),
    vanish,
]
const shoot = (n: number): HqSceneStep[] => [
    signal(`ready-${n}`),
    pose('stand', 500, { bubble: n === 1 ? 'basketball' : 'sneaky' }),
    pose('shoot', 600),
    signal(`shot-${n}`),
    pose('stand', 300),
    wait(`scored-${n}`),
    outcome(`shot-${n}`, [pose('celebrate', 1000, { bubble: ['fire', 'hundred', 'basketball'] })], [pose('celebrate', 1000, { bubble: ['party', 'muscle'] })], [pose('groan', 1100, { bubble: ['facepalm', 'grimace', 'sweat'] })]),
]
const watchShot = (n: number, near: boolean): HqSceneStep[] => [
    wait(`scored-${n}`),
    outcome(`shot-${n}`, [pose('celebrate', 900, { bubble: ['clap', 'fire'] })], [emote(['clap', 'shocked'], 900)], [pose('laugh', 1000, { swings: 2, bubble: near ? ['prank-grin', 'laugh'] : ['laugh', 'eye-roll'] })]),
]

// The paper ball: into the bin beside the desk, or off its rim onto the floor to be picked up.
const PAPER_BIN = 40
const toss = (n: number): HqSceneStep[] => [
    wait(`toss-${n}`),
    appear(deskOf('a', 8, 36)),
    fly(deskOf('a', PAPER_BIN, 16), 520, 26),
    outcome(`toss-${n}`, [fly(deskOf('a', PAPER_BIN, 2), 160)], [fly(deskOf('a', PAPER_BIN, 2), 160)], [fly(deskOf('a', PAPER_BIN + 18, 0), 320, 10), wait(`picked-${n}`)]),
    signal(`landed-${n}`),
    vanish,
]
const throwPaper = (n: number): HqSceneStep[] => [
    pose('throw', 450, n === 1 ? { bubble: 'note' } : {}),
    signal(`toss-${n}`),
    pose('stand', 300),
    wait(`landed-${n}`),
    outcome(
        `toss-${n}`,
        [pose('celebrate', 900, { bubble: ['basketball', 'fire', 'hundred'] })],
        [pose('celebrate', 900, { bubble: ['party', 'sparkles'] })],
        [pose('groan', 700, { bubble: ['facepalm', 'sweat'] }), walk(home(PAPER_BIN + 18)), pose('carry', 400), signal(`picked-${n}`), hold('paper-ball'), walk(home(PAPER_BIN)), pose('carry', 400), hold(null), walk(home()), pose('stand', 200)],
    ),
]

// Two on the couch: the TV or a game. The couch's three seats from left to right.
const couch = (seat: 0 | 1 | 2) => office('tv-couch', 0, -40 + seat * 40, 4)
const gamer = (first: boolean, controller: boolean): HqSceneStep[] => [
    ...(controller ? [hold('game-controller')] : []),
    pose(controller ? 'game' : 'lounge', 700, { swings: controller ? 2 : 0, bubble: controller ? 'game' : 'tv' }),
    ...banter(4, controller ? ['fire', 'steam', 'prank-grin', 'skull', 'laugh'] : ['laugh', 'shocked', 'popcorn', 'tv', 'mind-blown'], first),
    pose(controller ? 'game' : 'lounge', 1600, { swings: controller ? 3 : 0, bubble: controller ? ['fire', 'sweat', 'game'] : ['popcorn', 'laugh', 'shocked'] }),
]

export const HQ_LIFE_SCENES: Partial<Record<HqSceneId, HqScene>> = {
    'phone-laugh': floorScene(
        'phone-laugh',
        {
            a: [hold('phone'), walk(visitorOf('b')), signal('arrived'), pose('show', 1300, { bubble: 'phone' }), ...banter(4, ['laugh', 'mind-blown', 'sneaky'], false), wait('roared'), pose('laugh', 1300, { swings: 3, bubble: 'laugh' }), hold(null), walk(home())],
            b: [wait('arrived'), pose('sit-idle', 900, { bubble: ['sneaky', 'question'] }), ...banter(4, ['laugh', 'shocked', 'eye-roll'], true), pose('sit-talk', 1300, { swings: 3, bubble: 'laugh' }), signal('roared')],
        },
        { near: 'b', cue: 'arrived', bubbles: ['laugh', 'sneaky', 'question', 'eye-roll'] },
    ),
    stretch: soloScene('stretch', { a: [pose('stand', 300), pose('stretch', 2000, { swings: 2, bubble: ['sparkles', 'muscle'] }), pose('stand', 400, { bubble: 'sweat' }), pose('stretch', 1200, { swings: 1 }), emote(['sparkles', 'sweat'], 900)] }, { near: 'a', bubbles: ['muscle', 'eye-roll', 'sweat'] }),
    'phone-call': soloScene(
        'phone-call',
        {
            a: [hold('phone'), pose('phone', 700, { bubble: 'phone' }), walk(home(-30)), pose('phone', 1400, { bubble: ['question', 'idea', 'laugh'] }), walk(home(30)), pose('phone', 1400, { bubble: ['chart-up', 'handshake', 'thumbs-up'] }), walk(home(-18)), pose('phone', 1000, { bubble: ['laugh', 'wave'] }), hold(null), walk(home())],
        },
        { near: 'a', bubbles: ['eye-roll', 'sneaky', 'question'] },
    ),
    'high-five': floorScene(
        'high-five',
        {
            a: [walk(visitorOf('b')), signal('arrived'), pose('talk', 900, { swings: 1, bubble: ['wave', 'sparkles'] }), wait('up'), pose('celebrate', 800, { bubble: 'high-five' }), ...banter(2, ['party', 'fire'], false), walk(home())],
            b: [wait('arrived'), pose('stand', 400, { bubble: 'question' }), signal('up'), pose('celebrate', 800, { bubble: ['high-five', 'party'] }), ...banter(2, ['hundred', 'laugh'], true)],
        },
        { near: 'b', cue: 'up', bubbles: ['clap', 'party', 'eye-roll'] },
    ),
    'coffee-queue': floorScene('coffee-queue', {
        a: [walk(breakroom('coffee-machine')), signal('first'), pose('stand', 1500, { bubble: 'coffee' }), hold('mug'), walk(breakroom('coffee-machine', 48)), signal('next'), pose('sip', 1300, { bubble: ['heart', 'coffee'] }), ...banter(3, ['laugh', 'sparkles'], true), hold(null), walk(home())],
        b: [walk(breakroom('coffee-machine', 26)), emote(['sweat', 'eye-roll'], 900), wait('next'), walk(breakroom('coffee-machine')), pose('stand', 1200, { bubble: 'coffee' }), hold('mug'), pose('sip', 1100), ...banter(3, ['laugh', 'heart', 'thumbs-up'], false), hold(null), walk(home())],
    }),
    'water-cooler': floorScene('water-cooler', {
        a: [walk(breakroom('water-cooler', -12)), signal('here'), hold('mug'), pose('sip', 900), ...banter(5, ['sneaky', 'shocked', 'mind-blown', 'laugh'], true), hold(null), walk(home())],
        b: [walk(breakroom('water-cooler', 16)), wait('here'), ...banter(5, ['shocked', 'laugh', 'sneaky', 'question'], false), pose('laugh', 900, { swings: 2, bubble: 'laugh' }), walk(home())],
    }),
    'snack-raid': floorScene('snack-raid', {
        a: [walk(breakroom('snack-table')), pose('carry', 700, { bubble: 'sneaky' }), hold('doughnut'), signal('took'), pose('sip', 1300, { bubble: 'doughnut' }), wait('caught'), pose('groan', 900, { bubble: ['sweat', 'innocent'] }), emote(['sweat', 'grimace'], 900), hold(null), walk(home())],
        b: [wait('took'), walk(breakroom('snack-table', 28)), pose('talk', 900, { bubble: ['shocked', 'eye-roll'] }), signal('caught'), emote(['steam', 'eye-roll'], 1000), pose('laugh', 900, { swings: 2, bubble: 'laugh' }), walk(home())],
    }),
    'couch-nap': soloScene('couch-nap', { a: [walk(breakroom('couch')), pose('lounge', 700), pose('nap', 3400, { bubble: 'zzz' }), emote('zzz', 1400), pose('jump', 500, { bubble: 'shocked' }), walk(home())] }),
    'paper-ball': {
        id: 'paper-ball',
        ambient: true,
        kind: 'solo',
        guests: { min: 0, max: 0 },
        chime: { near: 'a', cue: 'landed-1', bubbles: ['clap', 'laugh', 'eye-roll', 'basketball'] },
        parts: {
            a: [pose('stand', 300), hold('paper-ball'), pose('carry', 500, { bubble: 'sneaky' }), hold(null), ...throwPaper(1), hold('paper-ball'), pose('carry', 400), hold(null), ...throwPaper(2)],
            bin: [appear(deskOf('a', PAPER_BIN, 0)), wait('landed-2')],
            paper: [...toss(1), ...toss(2)],
        },
    },
    'rubber-duck': floorScene(
        'rubber-duck',
        {
            a: [hold('rubber-duck'), walk(visitorOf('b')), emote('sneaky', 700), pose('carry', 600), hold(null), deskItem('b', 'rubber-duck'), signal('placed'), walk(home()), pose('celebrate', 900, { bubble: ['prank-grin', 'laugh'] })],
            b: [wait('placed'), pause(900), pose('sit-idle', 700, { bubble: 'question' }), emote(['duck', 'laugh'], 1000), pose('sit-talk', 1300, { swings: 2, bubble: ['heart', 'laugh'] })],
        },
        { near: 'b', cue: 'placed', bubbles: ['laugh', 'duck', 'sneaky'] },
    ),
    'doughnut-run': floorScene('doughnut-run', {
        a: [walk(breakroom('snack-table')), pose('carry', 900, { bubble: 'doughnut' }), hold('doughnut'), walk(visitorOf('b')), signal('arrived'), wait('stood'), give('doughnut', 'b'), signal('given'), pose('talk', 900, { swings: 1, bubble: ['wave', 'laugh'] }), ...banter(2, ['doughnut', 'laugh'], false), walk(home())],
        b: [wait('arrived'), pose('stand', 300), signal('stood'), wait('given'), pose('sip', 1600, { bubble: ['heart', 'doughnut'] }), ...banter(2, ['heart', 'thumbs-up'], true), pose('stand', 300)],
    }),
    stapler: floorScene(
        'stapler',
        {
            b: [deskItem('b', 'stapler'), pose('stand', 300), walk(breakroom('water-cooler')), signal('left'), hold('mug'), pose('sip', 2600), hold(null), walk(home()), pose('stand', 400), emote('question', 1300), emote('sneaky', 900), wait('grinned'), walk(visitorOf('a')), pose('talk', 900, { bubble: ['steam', 'eye-roll'] }), signal('found'), wait('sorry'), deskItem('a', null), hold('stapler'), walk(home()), pose('carry', 400), hold(null), deskItem('b', 'stapler'), pause(800)],
            a: [wait('left'), walk(visitorOf('b')), emote('sneaky', 700), pose('carry', 500), deskItem('b', null), hold('stapler'), walk(home()), pose('carry', 400), hold(null), deskItem('a', 'stapler'), pose('sit-idle', 300, { bubble: 'innocent' }), signal('grinned'), wait('found'), pose('sit-talk', 900, { bubble: ['innocent', 'sweat', 'laugh'] }), signal('sorry')],
        },
        { near: 'b', cue: 'grinned', bubbles: ['sneaky', 'laugh', 'innocent'] },
    ),
    spider: floorScene(
        'spider',
        {
            a: [hold('spider'), walk(visitorOf('b')), emote('sneaky', 700), pose('carry', 600), hold(null), deskItem('b', 'spider'), signal('set'), walk(home()), wait('screamed'), pose('laugh', 1400, { swings: 3, bubble: ['laugh', 'prank-grin'] })],
            b: [wait('set'), pause(1200), pose('jump', 700, { bubble: 'shocked' }), emote(['spider', 'shocked'], 900), signal('screamed'), pose('stand', 600, { bubble: 'steam' }), pose('carry', 500), deskItem('b', null), pose('groan', 900, { bubble: ['eye-roll', 'steam'] })],
        },
        { near: 'b', cue: 'screamed', bubbles: ['laugh', 'shocked', 'sneaky'] },
    ),
    'mail-run': soloScene('mail-run', { a: [walk(lobby('mail-desk', 22)), pose('carry', 900, { bubble: 'mail' }), hold('envelope'), emote(['wave', 'mail'], 900), walk(home()), pose('carry', 400), hold(null)] }),
    'coffee-cart': floorScene('coffee-cart', {
        a: [walk(lobby('coffee-machine', -16)), signal('a-here'), pose('stand', 1200, { bubble: 'coffee' }), hold('mug'), ...banter(3, ['laugh', 'coffee', 'sparkles'], true), pose('sip', 1100), hold(null), walk(home())],
        b: [walk(lobby('coffee-machine', 18)), wait('a-here'), pose('stand', 900, { bubble: 'coffee' }), hold('can'), ...banter(3, ['laugh', 'heart'], false), pose('sip', 1100), hold(null), walk(home())],
    }),
    delivery: soloScene(
        'delivery',
        {
            delivery: [appear(lobby('lobby-door')), hold('delivery-box'), walk(lobby('mail-desk', -24)), pose('stand', 700, { bubble: 'box' }), walk(visitorOf('a')), signal('arrived'), pose('carry', 600), hold(null), deskItem('a', 'delivery-box'), signal('dropped'), emote('wave', 900), walk(lobby('lobby-door')), vanish],
            a: [wait('arrived'), pose('sit-idle', 400, { bubble: 'question' }), wait('dropped'), pose('celebrate', 1000, { bubble: ['party', 'heart', 'box'] }), emote(['sparkles', 'mind-blown'], 900), pose('sit-idle', 300)],
        },
        { near: 'a', cue: 'dropped', bubbles: ['sneaky', 'question', 'box'] },
    ),
    'chief-hoop': chiefScene(
        'chief-hoop',
        { min: 0, max: 2 },
        {
            chief: [walk(office('hoop', 0, HOOP_SHOOTER)), ...shoot(1), ...shoot(2), walk(home())],
            basketball: [...shot(1), ...shot(2)],
            'guest-1': [walk(office('hoop', 0, HOOP_SHOOTER - 30)), ...watchShot(1, true), ...watchShot(2, true), walk(home())],
            'guest-2': [walk(office('hoop', 0, 40)), ...watchShot(1, false), ...watchShot(2, false), walk(home())],
        },
    ),
    'chief-bag': chiefScene('chief-bag', { min: 0, max: 1 }, {
        chief: [walk(office('punching-bag', 0, -20)), pose('stand', 300, { bubble: 'boxing' }), { do: 'jolt', kind: 'punching-bag', ms: 1600, swings: 4 }, pose('punch', 1600, { swings: 4 }), emote(['muscle', 'fire'], 900), { do: 'jolt', kind: 'punching-bag', ms: 1200, swings: 3 }, pose('punch', 1200, { swings: 3, bubble: ['boxing', 'steam'] }), pose('stand', 700, { bubble: 'sweat' }), walk(home())],
        'guest-1': [walk(office('punching-bag', 0, -54)), pose('talk', 900, { bubble: ['muscle', 'boxing'] }), ...banter(3, ['clap', 'shocked', 'fire'], true), walk(home())],
    }),
    'chief-tv': chiefScene('chief-tv', { min: 0, max: 2 }, {
        chief: [walk(couch(0)), ...gamer(true, false), walk(home())],
        'guest-1': [walk(couch(1)), ...gamer(false, false), walk(home())],
        'guest-2': [walk(couch(2)), pose('lounge', 900), emote(['popcorn', 'zzz'], 1000), pose('lounge', 2000, { bubble: ['laugh', 'shocked'] }), emote(['tv', 'laugh'], 900), walk(home())],
    }),
    'chief-games': chiefScene('chief-games', { min: 1, max: 2 }, {
        chief: [walk(couch(0)), ...gamer(true, true), outcome('winner', [pose('celebrate', 1000, { bubble: ['trophy', 'fire'] })], [pose('groan', 1000, { bubble: ['skull', 'steam'] })]), hold(null), walk(home())],
        'guest-1': [walk(couch(1)), ...gamer(false, true), outcome('winner', [pose('groan', 1000, { bubble: ['steam', 'skull'] })], [pose('celebrate', 1000, { bubble: ['trophy', 'prank-grin'] })]), hold(null), walk(home())],
        'guest-2': [walk(couch(2)), pose('lounge', 900, { bubble: 'popcorn' }), ...banter(3, ['laugh', 'shocked', 'fire'], false), outcome('winner', [emote(['clap', 'shocked'], 900)], [emote(['laugh', 'mind-blown'], 900)]), walk(home())],
    }),
    'new-hire': {
        id: 'new-hire',
        ambient: false,
        kind: 'event',
        guests: { min: 0, max: 0 },
        chime: { near: 'a', cue: 'seated', bubbles: ['wave', 'heart', 'party'] },
        parts: { a: [appear(lobby('lobby-door')), pose('wave', 900, { swings: 2, bubble: 'wave' }), walk(home()), signal('seated'), pose('wave', 900, { swings: 2, bubble: ['wave', 'sparkles'] })] },
    },
}

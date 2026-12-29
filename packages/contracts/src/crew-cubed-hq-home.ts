// [CREW-CUBED] Home Base. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The trips upstairs of a home (Jason, 2026-12-28): the family lives on the top floor and is never seen;
// the crew goes up to deliver messages, goods, packages and food, and only its legs show there. Butler
// runs up and down the most, and is worn out only once back at his desk. In a set without a family
// floor these scenes have nowhere to go and never play.

import type { HqProp } from './crew-cubed-hq-poses.js'
import { emote, hold, home, outcome, pose, upstairs, walk, type HqScene, type HqSceneStep } from './crew-cubed-hq-script.js'

const DOORS = [0, 1, 2, 3]
const CARRIED: readonly HqProp[] = ['envelope', 'delivery-box', 'pizza', 'doughnut', 'mug', 'folder']
const handOver: HqSceneStep[] = [pose('carry', 900), hold(null), pose('wave', 700)]
const toADoor = (key: string, dx: number): HqSceneStep => outcome(key, ...DOORS.map((door) => [walk(upstairs(door, dx))]))

export const HQ_HOME_SCENES: Partial<Record<HqScene['id'], HqScene>> = {
    'upstairs-delivery': {
        id: 'upstairs-delivery',
        ambient: true,
        kind: 'solo',
        guests: { min: 0, max: 0 },
        parts: { a: [pose('stand', 300), hold(CARRIED), toADoor('door', 0), ...handOver, walk(home()), emote(['check', 'sparkles', 'thumbs-up'], 900)] },
    },
    'butler-upstairs': {
        id: 'butler-upstairs',
        ambient: true,
        kind: 'chief',
        guests: { min: 0, max: 0 },
        parts: { chief: [pose('stand', 300), hold(['envelope', 'mug', 'folder', 'phone']), toADoor('door', -10), pose('talk', 1300), ...handOver, walk(home()), emote(['sweat', 'steam'], 1000), pose('stretch', 900)] },
    },
}

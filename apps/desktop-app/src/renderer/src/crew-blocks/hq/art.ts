// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The corporate set's art as URLs, by room kind and by status layer.

import type { HqRoomKind } from '@rerun/contracts'
import balcony from './art/corporate/balcony.svg'
import breakroom from './art/corporate/breakroom.svg'
import chiefsDesk from './art/corporate/chiefs-desk.svg'
import conference from './art/corporate/conference.svg'
import dept from './art/corporate/dept.svg'
import desk from './art/corporate/desk.svg'
import door from './art/corporate/door.svg'
import elevator from './art/corporate/elevator.svg'
import executive from './art/corporate/executive.svg'
import golf from './art/corporate/golf.svg'
import gym from './art/corporate/gym.svg'
import hoop from './art/corporate/hoop.svg'
import lampOn from './art/corporate/lamp-on.svg'
import lobby from './art/corporate/lobby.svg'
import punchingBag from './art/corporate/punching-bag.svg'
import screenLit from './art/corporate/screen-lit.svg'
import tv from './art/corporate/tv.svg'

export const ROOM_ART: Record<HqRoomKind, string> = {
    dept,
    executive,
    breakroom,
    lobby,
    'chiefs-desk': chiefsDesk,
    conference,
    golf,
    hoop,
    'punching-bag': punchingBag,
    gym,
    tv,
    balcony,
}

export const DESK_ART = { desk, lampOn, screenLit, door, elevator }

export const DESK_WIDTH = 58
export const DESK_HEIGHT = 40
export const DOOR_WIDTH = 24

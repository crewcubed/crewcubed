import { CUBE_NAMES, CUBE_SALT, cubeIndexOf, lookWearingCube, type CoworkerLook } from '@rerun/contracts'

import { hashUnit, type BuddyLook } from './look'

// Crew Cubed's cube agents, bundled so a coworker without a saved picture still wears one of them.
const CUBE_IMAGES: Record<(typeof CUBE_NAMES)[number], number> = {
    Chase: require('../../../assets/images/cubes/chase.png'),
    Grace: require('../../../assets/images/cubes/grace.png'),
    Leo: require('../../../assets/images/cubes/leo.png'),
    Quinn: require('../../../assets/images/cubes/quinn.png'),
    Faye: require('../../../assets/images/cubes/faye.png'),
    Holly: require('../../../assets/images/cubes/holly.png'),
    Dash: require('../../../assets/images/cubes/dash.png'),
    Blaze: require('../../../assets/images/cubes/blaze.png'),
    Milo: require('../../../assets/images/cubes/milo.png'),
    Bolt: require('../../../assets/images/cubes/bolt.png'),
    Judd: require('../../../assets/images/cubes/judd.png'),
    Belle: require('../../../assets/images/cubes/belle.png'),
    Sparky: require('../../../assets/images/cubes/sparky.png'),
    Hue: require('../../../assets/images/cubes/hue.png'),
    Winston: require('../../../assets/images/cubes/winston.png'),
    Gizmo: require('../../../assets/images/cubes/gizmo.png'),
    Sprocket: require('../../../assets/images/cubes/sprocket.png'),
    Stanley: require('../../../assets/images/cubes/stanley.png'),
    Atlas: require('../../../assets/images/cubes/atlas.png'),
    Stella: require('../../../assets/images/cubes/stella.png'),
    Penny: require('../../../assets/images/cubes/penny.png'),
    Trek: require('../../../assets/images/cubes/trek.png'),
    Tempo: require('../../../assets/images/cubes/tempo.png'),
    Poppy: require('../../../assets/images/cubes/poppy.png'),
    Morgan: require('../../../assets/images/cubes/morgan.png'),
    Bishop: require('../../../assets/images/cubes/bishop.png'),
    Ellie: require('../../../assets/images/cubes/ellie.png'),
    Flick: require('../../../assets/images/cubes/flick.png'),
    Goldie: require('../../../assets/images/cubes/goldie.png'),
    Haven: require('../../../assets/images/cubes/haven.png'),
    Roger: require('../../../assets/images/cubes/roger.png'),
    Buck: require('../../../assets/images/cubes/buck.png'),
    Page: require('../../../assets/images/cubes/page.png'),
    Bobbi: require('../../../assets/images/cubes/bobbi.png'),
    Rudy: require('../../../assets/images/cubes/rudy.png'),
    Shay: require('../../../assets/images/cubes/shay.png'),
    Sunny: require('../../../assets/images/cubes/sunny.png'),
    Gem: require('../../../assets/images/cubes/gem.png'),
    Biscuit: require('../../../assets/images/cubes/biscuit.png'),
    Ivy: require('../../../assets/images/cubes/ivy.png'),
    Chief: require('../../../assets/images/cubes/chief.png'), // Chief's own cube, pick-only
    Butler: require('../../../assets/images/cubes/butler.png'),
    Rosie: require('../../../assets/images/cubes/rosie.png'),
    Basil: require('../../../assets/images/cubes/basil.png'),
    Dottie: require('../../../assets/images/cubes/dottie.png'),
    Fern: require('../../../assets/images/cubes/fern.png'),
    Cash: require('../../../assets/images/cubes/cash.png'),
    Velvet: require('../../../assets/images/cubes/velvet.png'),
    Scout: require('../../../assets/images/cubes/scout.png'),
    Sage: require('../../../assets/images/cubes/sage.png'),
    Skye: require('../../../assets/images/cubes/skye.png'),
    Rex: require('../../../assets/images/cubes/rex.png'),
    Pip: require('../../../assets/images/cubes/pip.png'),
    Marlowe: require('../../../assets/images/cubes/marlowe.png'),
    Ace: require('../../../assets/images/cubes/ace.png'),
    Sarge: require('../../../assets/images/cubes/sarge.png'),
    Quill: require('../../../assets/images/cubes/quill.png'),
    Nana: require('../../../assets/images/cubes/nana.png'),
    Fizz: require('../../../assets/images/cubes/fizz.png'),
    Chip: require('../../../assets/images/cubes/chip.png'),
    Tux: require('../../../assets/images/cubes/tux.png'),
    Suds: require('../../../assets/images/cubes/suds.png'),
    Melody: require('../../../assets/images/cubes/melody.png'),
}

export const CUBES: readonly { name: string; image: number }[] = CUBE_NAMES.map(name => ({ name, image: CUBE_IMAGES[name] }))

// The cube picked for it and saved in its look, else the one hashed from its id.
export function cubeOf(agentId: string, look?: Partial<Pick<CoworkerLook, 'eyes' | 'mouth' | 'material'>> | null) {
    return CUBES[cubeIndexOf(look, hashUnit(agentId, CUBE_SALT))]
}

// A look to try on that wears cube `index`, for a preview before anything is saved.
export function triedCube(index: number): BuddyLook {
    const { eyes, mouth, material } = lookWearingCube<CoworkerLook>({ eyes: 'pill', mouth: 'none', color: '#000000' }, index)
    return { eyes, mouth, material }
}

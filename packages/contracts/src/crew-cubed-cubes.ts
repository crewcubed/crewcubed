// [CREW-CUBED] Cube faces. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The cube agent a coworker wears when it has no picture. A picked cube is saved in its look, in the
// three fields the agent list hands every client as saved: `material` marks it, `eyes` and `mouth`
// number it. A coworker nobody dressed has no material and wears the cube hashed from its id.

import { COWORKER_EYES, COWORKER_MOUTHS, type CoworkerLook } from './coworker-look.js'

// The Home Crew's cubes (Jason, 2026-12-28): picked only, like Chief's, and offered where Butler leads.
export const HOME_CUBE_NAMES = [
    'Butler', 'Rosie', 'Basil', 'Dottie', 'Fern', 'Cash', 'Velvet', 'Scout', 'Sage', 'Skye', 'Rex',
    'Pip', 'Marlowe', 'Ace', 'Sarge', 'Quill', 'Nana', 'Fizz', 'Chip', 'Tux', 'Suds', 'Melody',
] as const

export const CUBE_NAMES = [
    'Chase', 'Grace', 'Leo', 'Quinn', 'Faye', 'Holly', 'Dash', 'Blaze', 'Milo', 'Bolt',
    'Judd', 'Belle', 'Sparky', 'Hue', 'Winston', 'Gizmo', 'Sprocket', 'Stanley', 'Atlas', 'Stella',
    'Penny', 'Trek', 'Tempo', 'Poppy', 'Morgan', 'Bishop', 'Ellie', 'Flick', 'Goldie', 'Haven',
    'Roger', 'Buck', 'Page', 'Bobbi', 'Rudy', 'Shay', 'Sunny', 'Gem', 'Biscuit', 'Ivy',
    // Chief's own cube (Jason, 2026-12-16): any Crew Member may pick it, nobody is hashed to it.
    'Chief',
    ...HOME_CUBE_NAMES,
] as const

const HOME_CUBES: ReadonlySet<string> = new Set(HOME_CUBE_NAMES)
export const isHomeCube = (index: number): boolean => HOME_CUBES.has(CUBE_NAMES[index] ?? '')

// The cubes a coworker nobody dressed is hashed to: the first 40, as before Chief's cube was added, so
// no undressed coworker changes face.
export const HASHED_CUBES = 40

// The salt of the FNV `hashUnit` the apps already carry (`@rerun/ui/iso-grid`, the phone's buddy look).
export const CUBE_SALT = 7

const PICKED_MATERIAL = 'knit'

export type CubeFields = Partial<Pick<CoworkerLook, 'eyes' | 'mouth' | 'material'>>

export function pickedCubeIndex(look: CubeFields | null | undefined): number | null {
    if (!look?.eyes || !look.mouth || look.material !== PICKED_MATERIAL) return null
    const eyes = COWORKER_EYES.indexOf(look.eyes)
    const mouth = COWORKER_MOUTHS.indexOf(look.mouth)
    if (eyes < 0 || mouth < 0) return null
    const index = mouth * COWORKER_EYES.length + eyes
    return index < CUBE_NAMES.length ? index : null
}

// `idHash` is `hashUnit(agentId, CUBE_SALT)`, in [0, 1).
// A picked cube is shown over a picture from the organization's library (Jason, 2026-12-17: Chief kept his
// install picture whatever cube the phone gave him); a photo uploaded for the coworker alone still wins.
export function pickHidesPicture(look: (CubeFields & Partial<Pick<CoworkerLook, 'image' | 'upload'>>) | null | undefined): boolean {
    if (pickedCubeIndex(look) === null) return false
    return !(look?.image && look.upload && look.upload.id === look.image.id)
}

export function cubeIndexOf(look: CubeFields | null | undefined, idHash: number): number {
    return pickedCubeIndex(look) ?? Math.floor(idHash * HASHED_CUBES)
}

// The look to save so the coworker wears cube `index`: its colour and sticker are kept, and the
// pictures are the hub's to keep.
export function lookWearingCube<T extends CoworkerLook>(look: T, index: number): T {
    const cube = Math.max(0, Math.min(CUBE_NAMES.length - 1, Math.trunc(index)))
    return { ...look, eyes: COWORKER_EYES[cube % COWORKER_EYES.length], mouth: COWORKER_MOUTHS[Math.floor(cube / COWORKER_EYES.length)], material: PICKED_MATERIAL }
}

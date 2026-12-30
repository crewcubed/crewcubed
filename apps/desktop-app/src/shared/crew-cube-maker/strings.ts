// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The words of making a cube: the phone's (apps/mobile crew-cubed-messages.ts, `mobileCubeMaker`), in English for every
// locale until the pack is translated.
import type { CUSTOM_CUBE_CLOTHES, CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_HELD } from '@rerun/contracts'

type Part = (typeof CUSTOM_CUBE_FACES | typeof CUSTOM_CUBE_HATS | typeof CUSTOM_CUBE_CLOTHES | typeof CUSTOM_CUBE_HELD)[number]

export const CUBE_MAKER_STRINGS = {
    open: 'Make Your Own Cube',
    title: 'Make Your Own Cube',
    cube: 'Your cube',
    surprise: 'Surprise Me',
    save: 'Save Cube',
    cancel: 'Cancel',
    anyColor: 'Any color',
    none: 'None',
    saveFailed: "Couldn't save the cube. Try again.",
    signedOut: 'Sign in to your workspace first, then try again.',
    rows: { color: 'Color', face: 'Face', hat: 'Hat', clothes: 'Outfit', held: 'In Its Hand' },
    // In the order of CUSTOM_CUBE_COLORS.
    colors: ['Blue', 'Green', 'Yellow', 'Orange', 'Red', 'Pink', 'Purple', 'Navy', 'White', 'Black'],
} as const

export const CUBE_PART_NAMES: Record<Part, string> = {
    happy: 'Happy', cheeky: 'Cheeky', wink: 'Wink', bold: 'Bold', star: 'Starry', calm: 'Calm', dreamy: 'Dreamy', sly: 'Sly', pixel: 'Pixel', open: 'Cheerful', grin: 'Grin', laugh: 'Laughing',
    chef: 'Chef hat', cap: 'Cap', cowboy: 'Cowboy hat',
    suit: 'Suit', apron: 'Apron', overalls: 'Overalls',
    mug: 'Mug', clipboard: 'Clipboard', wrench: 'Wrench',
}

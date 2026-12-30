// [CREW-CUBED] What a cube the customer makes can wear, and what each thing is called
// (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A name on the left is never used again for another part: codes saved long ago still hold it. None is in two lists.

const FACES = {
    happy: 'Happy', cheeky: 'Cheeky', wink: 'Wink', bold: 'Bold', star: 'Starry', calm: 'Calm', dreamy: 'Dreamy', sly: 'Sly', pixel: 'Pixel', open: 'Cheerful', grin: 'Grin', laugh: 'Laughing',
    lashes: 'Lashes', lipstick: 'Lipstick', blush: 'Blush', love: 'In love', shy: 'Shy', smirk: 'Smirk', silly: 'Silly', surprised: 'Surprised', determined: 'Determined', thinking: 'Thinking',
    sleepy: 'Sleepy', tears: 'Tears of joy', mustache: 'Mustache', beard: 'Beard', glasses: 'Glasses', cateye: 'Cat-eye glasses', shades: 'Sunglasses', music: 'Music', money: 'Money', robot: 'Robot',
} as const

const HATS = {
    chef: 'Chef hat', cap: 'Cap', cowboy: 'Cowboy hat',
    beanie: 'Beanie', beret: 'Beret', bucket: 'Bucket hat', fedora: 'Fedora', tophat: 'Top hat', sunhat: 'Sun hat', visor: 'Visor', bandana: 'Bandana', headband: 'Headband', bow: 'Bow', flowercrown: 'Flower crown',
    tiara: 'Tiara', crown: 'Crown', headphones: 'Headphones', earmuffs: 'Earmuffs', party: 'Party hat', graduation: 'Graduation cap', hardhat: 'Hard hat', nurse: 'Nurse cap', pilot: 'Pilot cap',
} as const

const WOMENS = {
    blouse: 'Blouse and skirt', blazer: 'Blazer and necklace', cardigan: 'Cardigan and pearls', denimskirt: 'Striped top and denim skirt', wrapdress: 'Wrap dress', polkadot: 'Polka dot dress', sundress: 'Sundress',
    blackdress: 'Little black dress', gown: 'Evening gown', jumpsuit: 'Jumpsuit', yoga: 'Yoga top', tennis: 'Tennis dress', tutu: 'Tutu', sari: 'Sari',
} as const

const MENS = {
    threepiece: 'Three-piece suit', tuxedo: 'Tuxedo', tweedvest: 'Tweed vest and bow tie', suspenders: 'Shirt and suspenders', sweater: 'Sweater and tie', polo: 'Polo shirt', flannel: 'Flannel shirt', hawaiian: 'Hawaiian shirt',
    biker: 'Leather jacket', varsity: 'Varsity jacket', football: 'Football jersey', barber: 'Barber vest', kilt: 'Kilt',
} as const

const ANYONES = {
    suit: 'Suit', apron: 'Apron', overalls: 'Overalls',
    hoodie: 'Hoodie', denimjacket: 'Denim jacket', tracksuit: 'Tracksuit', pajamas: 'Pajamas', wintercoat: 'Winter coat', trench: 'Trench coat', basketball: 'Basketball jersey',
    scrubs: 'Scrubs', doctor: "Doctor's coat", chefjacket: 'Chef jacket', safety: 'Safety vest', kimono: 'Kimono', superhero: 'Superhero suit',
} as const

const HELD = {
    mug: 'Mug', clipboard: 'Clipboard', wrench: 'Wrench',
    laptop: 'Laptop', phone: 'Phone', tablet: 'Tablet', calculator: 'Calculator', briefcase: 'Briefcase', handbag: 'Handbag', shopping: 'Shopping bags', book: 'Book', magnifier: 'Magnifying glass', megaphone: 'Megaphone',
    camera: 'Camera', microphone: 'Microphone', guitar: 'Guitar', paintbrush: 'Paintbrush', controller: 'Game controller', hammer: 'Hammer', stethoscope: 'Stethoscope', dumbbell: 'Dumbbell', racket: 'Tennis racket',
    soccer: 'Soccer ball', trophy: 'Trophy', flowers: 'Flowers', boba: 'Boba tea', umbrella: 'Umbrella',
} as const

const TEXTURES = { denim: 'Denim', corduroy: 'Corduroy', knit: 'Knit', fur: 'Fur', leather: 'Leather', chrome: 'Chrome', glass: 'Glass', glitter: 'Glitter' } as const

const COLORS = {
    '#2b8cf0': 'Blue', '#17a673': 'Green', '#f2c21b': 'Yellow', '#f26a1b': 'Orange', '#d92b2b': 'Red', '#e83a7a': 'Pink', '#7a3df0': 'Purple', '#0f1b4c': 'Navy', '#f2f2f2': 'White', '#2c2c2c': 'Black',
    '#6cc5f2': 'Sky', '#12a5a5': 'Teal', '#8fce2b': 'Lime', '#1d5a3a': 'Forest', '#f27f66': 'Coral', '#b59cf2': 'Lavender', '#7d1f35': 'Maroon', '#7a4a2c': 'Brown', '#d9c3a0': 'Sand', '#8e949c': 'Gray',
} as const

type Names<List> = readonly [Extract<keyof List, string>, ...Extract<keyof List, string>[]]
const names = <List extends object>(list: List) => Object.keys(list) as unknown as Names<List>

export const CUSTOM_CUBE_FACES = names(FACES)
export const CUSTOM_CUBE_HATS = names(HATS)
export const CUSTOM_CUBE_HELD = names(HELD)
export const CUSTOM_CUBE_TEXTURES = names(TEXTURES)
// Only the order they are offered in: any cube can wear any of them.
export const CUSTOM_CUBE_CLOTHES_GROUPS = { womens: names(WOMENS), mens: names(MENS), anyones: names(ANYONES) } as const
export const CUSTOM_CUBE_CLOTHES = names({ ...ANYONES, ...WOMENS, ...MENS })
// The colors offered first, picked by eye; any other is a hue away.
export const CUSTOM_CUBE_COLORS = names(COLORS)

// In English until the packs are translated.
export const CUSTOM_CUBE_COLOR_NAMES: Readonly<Record<(typeof CUSTOM_CUBE_COLORS)[number], string>> = COLORS
export const CUSTOM_CUBE_PART_NAMES = { ...FACES, ...HATS, ...ANYONES, ...WOMENS, ...MENS, ...HELD, ...TEXTURES } as const

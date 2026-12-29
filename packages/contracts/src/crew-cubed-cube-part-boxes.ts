// [CREW-CUBED] Where each picture of apps/crew-cubed-service/cube-parts sits in the square a custom cube is drawn
// in: [x, y, width, height]. Written with the art; not part of Rerun.
export const CUBE_PART_SIDE = 640

export const CUBE_PART_BOXES = {
    'legs-tint': [123, 457, 258, 179],
    'legs-over': [123, 457, 257, 178],
    'body-tint': [87, 221, 335, 331],
    'body-over': [87, 221, 335, 331],
    'arms-hold-tint': [25, 350, 466, 206],
    'arms-hold-over': [26, 350, 464, 205],
    'arms-rest-tint': [31, 349, 450, 189],
    'arms-rest-over': [33, 349, 448, 188],
    'face-happy': [211, 311, 189, 130],
    'face-cheeky': [213, 288, 182, 153],
    'face-wink': [202, 302, 196, 115],
    'face-bold': [226, 284, 144, 142],
    'face-star': [212, 293, 186, 148],
    'face-calm': [209, 317, 179, 97],
    'face-dreamy': [186, 281, 212, 156],
    'face-sly': [191, 281, 199, 160],
    'face-pixel': [222, 301, 157, 140],
    'face-open': [213, 305, 185, 136],
    'face-grin': [209, 281, 173, 160],
    'face-laugh': [186, 281, 212, 160],
    'hat-chef': [68, 11, 355, 239],
    'hat-cap': [71, 99, 370, 194],
    'hat-cowboy': [54, 97, 394, 186],
    'wear-suit': [84, 412, 340, 152],
    'wear-apron': [80, 412, 344, 160],
    'wear-overalls': [82, 397, 345, 160],
    'hold-mug': [472, 381, 161, 137],
    'hold-clipboard': [449, 345, 141, 182],
    'hold-wrench': [415, 269, 118, 259],
} as const satisfies Record<string, readonly [number, number, number, number]>
export type CubePart = keyof typeof CUBE_PART_BOXES

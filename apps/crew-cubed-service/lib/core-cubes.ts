// [CREW-CUBED] A Core Crew arrives without its pictures: an install leaves them out. Each of its Crew Members gets back the
// cube its original wears, or our checker on the Mac mini gives it a random one within a minute.
import type { CUBE_NAMES } from '@rerun/contracts'
import { z } from 'zod'

import type { ApprovedOperation, ChiefOperation, OrgCall } from './hub.js'

// Who wears what in the Template Studio, where one name is always the same cube. Checked there on 2026-12-27. The Home Crew's own cubes are those of chief/home-crew.json and chief/home-templates.json.
export const CORE_CUBES: Readonly<Record<string, (typeof CUBE_NAMES)[number]>> = {
    Ada: 'Dottie',
    Addie: 'Blaze',
    Ally: 'Gem',
    Angus: 'Gizmo',
    April: 'Leo',
    Basil: 'Leo',
    Belle: 'Belle',
    Bianca: 'Hue',
    Bill: 'Milo',
    Bo: 'Rex',
    Brett: 'Rudy',
    Byron: 'Trek',
    Callie: 'Gem',
    Cassius: 'Penny',
    Chase: 'Chase',
    Clara: 'Judd',
    Coco: 'Basil',
    Constance: 'Bolt',
    Cyrus: 'Ellie',
    Daisy: 'Pip',
    Dash: 'Dash',
    Dean: 'Haven',
    Demi: 'Ellie',
    Devon: 'Gizmo',
    Dottie: 'Page',
    Drew: 'Rudy',
    Edith: 'Quinn',
    Faye: 'Faye',
    Finn: 'Sage',
    Gigi: 'Fizz',
    Grace: 'Grace',
    Hank: 'Ellie',
    Holly: 'Holly',
    Hope: 'Dash',
    Ines: 'Page',
    Iona: 'Hue',
    Joy: 'Goldie',
    Jules: 'Quill',
    June: 'Scout',
    Juno: 'Blaze',
    Kay: 'Winston',
    Kip: 'Cash',
    Kira: 'Morgan',
    Knox: 'Sarge',
    Lena: 'Velvet',
    Lenny: 'Morgan',
    Leo: 'Leo',
    Ling: 'Atlas',
    Lucy: 'Hue',
    Lyle: 'Judd',
    Mack: 'Buck',
    Marco: 'Skye',
    Margo: 'Penny',
    Marlo: 'Blaze',
    Mia: 'Milo',
    Miles: 'Roger',
    Nell: 'Marlowe',
    Nina: 'Shay',
    Olive: 'Shay',
    Opal: 'Roger',
    Otis: 'Tux',
    Paige: 'Tempo',
    Pam: 'Tempo',
    Patty: 'Morgan',
    Paula: 'Morgan',
    Penny: 'Penny',
    Poppy: 'Poppy',
    Priya: 'Bolt',
    Quinn: 'Quinn',
    Reid: 'Ace',
    Rhea: 'Flick',
    Rhett: 'Haven',
    Rita: 'Faye',
    Rosie: 'Rosie',
    Roxy: 'Flick',
    Sage: 'Sparky',
    Scott: 'Flick',
    Scout: 'Morgan',
    Shay: 'Shay',
    Skipper: 'Sprocket',
    Stanley: 'Stanley',
    Stella: 'Stella',
    Sterling: 'Goldie',
    Tess: 'Dash',
    Tessa: 'Page',
    Vera: 'Bishop',
    Victor: 'Goldie',
    Wren: 'Nana',
    Xena: 'Ellie',
}

const PICTURE_TIMEOUT_MS = 10_000
const library = z.object({ images: z.array(z.object({ id: z.string(), name: z.string() })) })
const crew = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string() })) })

// `read` and `write` are apart because Chief's own client cannot write. A picture never fails an install.
export async function wearOwnCubes(read: OrgCall<Extract<ChiefOperation, 'listCoworkerImages' | 'listCoworkers'>>, write: OrgCall<Extract<ApprovedOperation, 'updateCoworker'>>, workspaceId: number, coworkerIds: string[]): Promise<void> {
    try {
        const timeoutMs = PICTURE_TIMEOUT_MS
        const [{ images }, { agents }] = await Promise.all([
            read('listCoworkerImages', { timeoutMs }).then(answer => library.parse(answer)),
            read('listCoworkers', { params: { workspaceId }, timeoutMs }).then(answer => crew.parse(answer)),
        ])
        const given = await Promise.allSettled(
            agents.flatMap(({ id, name }) => {
                const cube = coworkerIds.includes(id) && Object.hasOwn(CORE_CUBES, name) ? CORE_CUBES[name] : undefined
                const imageId = cube && images.find(image => image.name === cube)?.id
                return imageId ? [write('updateCoworker', { params: { workspaceId, coworkerId: id }, body: { imageId }, timeoutMs })] : []
            }),
        )
        const failed = given.filter(({ status }) => status === 'rejected').length
        if (failed) console.error('[crew-cubed-service] core cubes: not given', workspaceId, failed)
    } catch (err) {
        console.error('[crew-cubed-service] core cubes: not read', workspaceId, err instanceof Error ? err.name : 'unknown')
    }
}

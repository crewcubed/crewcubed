// [CREW-CUBED] What an app knows of the cubes customers made (docs/crew-cubed/designs/custom-cubes.md): the codes it
// keeps, and which pictures to ask the service about. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not
// part of Rerun.
//
// A code never changes, so a known one is never asked again. A picture without one is a photo, or a cube saved this very
// moment: it is asked again a few times.
import type { CoworkerLook } from './coworker-look.js'
import { CUSTOM_CUBE_READ_MAX, type CustomCubeCodes } from './crew-cubed-custom-cube.js'

const ASK_AGAIN_MS = [5_000, 60_000, 600_000]

type Options = {
    saved: CustomCubeCodes
    // Null when the service could not answer: that is no answer about the pictures either.
    ask(imageIds: string[]): Promise<CustomCubeCodes | null>
    keep(codes: CustomCubeCodes): void
    now?: () => number
}

type Worn = Partial<Pick<CoworkerLook, 'image' | 'upload'>> | null | undefined

export class CustomCubeBook {
    // Replaced, never changed, when a code is learned.
    codes: CustomCubeCodes
    private readonly without = new Map<string, { times: number; at: number }>()
    private readonly asking = new Set<string>()
    private readonly now: () => number

    constructor(private readonly options: Options) {
        this.codes = options.saved
        this.now = options.now ?? Date.now
    }

    add(codes: CustomCubeCodes): void {
        this.codes = { ...this.codes, ...codes }
        this.options.keep(this.codes)
    }

    // Whether it learned a code. Only an uploaded picture can be a custom cube.
    async learn(looks: Iterable<Worn>): Promise<boolean> {
        const uploads = new Set([...looks].flatMap(look => (look?.image && look.image.id === look.upload?.id ? [look.image.id] : [])))
        const wanted = [...uploads].filter(id => !Object.hasOwn(this.codes, id) && !this.asking.has(id) && this.isDue(id)).slice(0, CUSTOM_CUBE_READ_MAX)
        if (wanted.length === 0) return false
        for (const id of wanted) this.asking.add(id)
        try {
            const answer = await this.options.ask(wanted)
            if (!answer) return false
            const found = wanted.filter(id => Object.hasOwn(answer, id))
            for (const id of wanted) if (!found.includes(id)) this.without.set(id, { times: (this.without.get(id)?.times ?? 0) + 1, at: this.now() })
            if (found.length > 0) this.add(Object.fromEntries(found.map(id => [id, answer[id] as string])))
            return found.length > 0
        } finally {
            for (const id of wanted) this.asking.delete(id)
        }
    }

    private isDue(id: string): boolean {
        const missed = this.without.get(id)
        return !missed || this.now() - missed.at >= (ASK_AGAIN_MS[missed.times - 1] ?? ASK_AGAIN_MS.at(-1)!)
    }
}

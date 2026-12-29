// [CREW-CUBED] What the desktop knows of the cubes customers made (custom-cubes.ts), apart from Electron. Added by Crew
// Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import type { CustomCubeCodes } from '@rerun/contracts'

const ASK_AGAIN_MS = [5_000, 60_000, 600_000]

type Options = {
    saved: CustomCubeCodes
    most: number
    // Null when the service could not answer: that is no answer about the pictures either.
    ask(imageIds: string[]): Promise<CustomCubeCodes | null>
    keep(codes: CustomCubeCodes): void
    now?: () => number
}

export class CodeBook {
    private readonly known: Map<string, string>
    private readonly without = new Map<string, { times: number; at: number }>()
    private readonly asking = new Set<string>()
    private readonly now: () => number

    constructor(private readonly options: Options) {
        this.known = new Map(Object.entries(options.saved))
        this.now = options.now ?? Date.now
    }

    codeOf(imageId: string): string | null {
        return this.known.get(imageId) ?? null
    }

    // Whether it learned a code.
    async learn(imageIds: readonly string[]): Promise<boolean> {
        const wanted = [...new Set(imageIds)].filter(id => !this.known.has(id) && !this.asking.has(id) && this.isDue(id)).slice(0, this.options.most)
        if (wanted.length === 0) return false
        for (const id of wanted) this.asking.add(id)
        try {
            const codes = await this.options.ask(wanted)
            if (!codes) return false
            const found = wanted.filter(id => typeof codes[id] === 'string')
            for (const id of found) this.known.set(id, codes[id] as string)
            for (const id of wanted) if (!found.includes(id)) this.without.set(id, { times: (this.without.get(id)?.times ?? 0) + 1, at: this.now() })
            if (found.length > 0) this.options.keep(Object.fromEntries(this.known))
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

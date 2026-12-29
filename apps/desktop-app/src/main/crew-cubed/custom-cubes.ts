// [CREW-CUBED] The cubes customers make (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork of
// Rerun (AGPL-3.0-only); not part of Rerun.
//
// Which cube an uploaded picture was drawn from, asked of the Crew Cubed service by the picture's id. A code never
// changes, so one that is known is kept on disk and never asked again. A picture without one is a photo, or a cube
// saved this very moment: it is asked again a few times.
import { CUSTOM_CUBE_READ_MAX, customCubeCodesSchema, type CoworkerLook, type CustomCubeCodes } from '@rerun/contracts'
import { app } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CodeBook } from './custom-cubes-model'
import { callCrewService } from './service-call'
import { serviceRequest } from './upgrades-model'

const file = () => join(app.getPath('userData'), 'crew-custom-cubes.json')

function saved(): CustomCubeCodes {
    try {
        const parsed = customCubeCodesSchema.safeParse(JSON.parse(readFileSync(file(), 'utf8')))
        return parsed.success ? parsed.data.cubes : {}
    } catch {
        return {}
    }
}

async function ask(imageIds: string[]): Promise<CustomCubeCodes | null> {
    const answer = await callCrewService((service, token, workspace) => serviceRequest(service, token, workspace, '/v1/custom-cubes', 'POST', { imageIds }), customCubeCodesSchema, { signedOut: '' })
    return answer.ok ? answer.value.cubes : null
}

let book: CodeBook | null = null
const codes = (): CodeBook =>
    (book ??= new CodeBook({
        saved: saved(),
        ask,
        most: CUSTOM_CUBE_READ_MAX,
        keep: cubes => {
            try {
                writeFileSync(file(), JSON.stringify({ cubes }))
            } catch (error) {
                console.error('[crew-cubed] custom cubes not saved:', error)
            }
        },
    }))

type Worn = Partial<Pick<CoworkerLook, 'image' | 'upload'>> | null

export function customCubeCodeFor(look: Worn): string | null {
    const id = look?.image?.id
    return id && id === look?.upload?.id ? codes().codeOf(id) : null
}

// `changed` is called once more is known.
export function learnCustomCubes(looks: Iterable<Worn>, changed: () => void): void {
    const ids = [...looks].flatMap(look => (look?.image && look.image.id === look.upload?.id ? [look.image.id] : []))
    void codes()
        .learn(ids)
        .then(news => news && changed())
        .catch(error => console.warn('[crew-cubed] custom cubes not read:', error instanceof Error ? error.message : error))
}

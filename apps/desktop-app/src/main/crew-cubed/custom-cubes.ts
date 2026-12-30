// [CREW-CUBED] The cubes customers make (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork of
// Rerun (AGPL-3.0-only); not part of Rerun.
//
// Which cube an uploaded picture was drawn from, asked of the Crew Cubed service and kept on disk.
import { CustomCubeBook, customCubeCodesSchema, customCubeCodeWorn, type CoworkerImageRef, type CoworkerLook, type CustomCubeCodes } from '@rerun/contracts'
import { app } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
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

function keep(cubes: CustomCubeCodes): void {
    try {
        writeFileSync(file(), JSON.stringify({ cubes }))
    } catch (error) {
        console.error('[crew-cubed] custom cubes not saved:', error)
    }
}

async function ask(imageIds: string[]): Promise<CustomCubeCodes | null> {
    const answer = await callCrewService((service, token, workspace) => serviceRequest(service, token, workspace, '/v1/custom-cubes', 'POST', { imageIds }), customCubeCodesSchema, { signedOut: '' })
    return answer.ok ? answer.value.cubes : null
}

let book: CustomCubeBook | null = null
const cubes = (): CustomCubeBook => (book ??= new CustomCubeBook({ saved: saved(), ask, keep }))

export const rememberCustomCube = (imageId: string, code: string): void => cubes().add({ [imageId]: code })

export const customCubeCodeFor = (look: CoworkerLook | null): string | null => customCubeCodeWorn(look, cubes().codes)

// For one Crew Member, asked now if it is not known: the dock publishes the picture worn, not whether it was uploaded.
export async function readCustomCubeCode({ image }: { image?: CoworkerImageRef }): Promise<string | null> {
    await cubes().learn([{ image, upload: image }])
    return customCubeCodeWorn({ image }, cubes().codes)
}

// `changed` is called once more is known.
export function learnCustomCubes(looks: Iterable<CoworkerLook | null>, changed: () => void): void {
    void cubes()
        .learn(looks)
        .then(news => news && changed())
        .catch(error => console.warn('[crew-cubed] custom cubes not read:', error instanceof Error ? error.message : error))
}

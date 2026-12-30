// [CREW-CUBED] The cubes customers make (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork of
// Rerun (AGPL-3.0-only); not part of Rerun.
//
// Which cube an uploaded picture was drawn from, asked of the Crew Cubed service and kept on the phone.
import { CustomCubeBook, customCubeCode, customCubeCodesSchema, savedCustomCubeSchema, type BoardAgent, type CustomCube, type CustomCubeCodes } from '@rerun/contracts'
import { File, Paths } from 'expo-file-system'
import { useEffect, useSyncExternalStore } from 'react'

import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'

import { callService, ServiceCallError, type ServiceCaller } from './crew-cubed-service'

const PATH = '/v1/custom-cubes'
const file = () => new File(Paths.document, 'crew-cubed-custom-cubes.json')

function saved(): CustomCubeCodes {
    try {
        const kept = file()
        const parsed = kept.exists ? customCubeCodesSchema.safeParse(JSON.parse(kept.textSync())) : null
        return parsed?.success ? parsed.data.cubes : {}
    } catch {
        return {}
    }
}

function keep(cubes: CustomCubeCodes): void {
    try {
        file().write(JSON.stringify({ cubes }))
    } catch (error) {
        console.warn('[mobile.customCubes] not kept on the phone', error)
    }
    for (const listener of listeners) listener()
}

const listeners = new Set<() => void>()
let asker: ServiceCaller | null = null

async function ask(imageIds: string[]): Promise<CustomCubeCodes | null> {
    if (!SERVICE_ORIGIN || !asker) return null
    try {
        return (await callService(SERVICE_ORIGIN, asker, PATH, customCubeCodesSchema, { method: 'POST', body: { imageIds } })).cubes
    } catch (error) {
        console.warn('[mobile.customCubes] not read', error)
        return null
    }
}

let book: CustomCubeBook | null = null
const cubes = (): CustomCubeBook => (book ??= new CustomCubeBook({ saved: saved(), ask, keep }))

const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
}

export const useCustomCubeCodes = (): CustomCubeCodes => useSyncExternalStore(subscribe, () => cubes().codes)

export function useLearnCustomCubes(caller: ServiceCaller | null, agents: readonly BoardAgent[] | undefined): void {
    const accessToken = caller?.accessToken
    const workspaceId = caller?.workspaceId
    useEffect(() => {
        if (!accessToken || workspaceId === undefined || !agents) return
        asker = { accessToken, workspaceId }
        void cubes().learn(agents.map(agent => agent.look))
    }, [accessToken, workspaceId, agents])
}

// Known at once, without waiting for the service to be asked.
export const rememberCustomCubes = (codes: CustomCubeCodes): void => cubes().add(codes)

const wearerPath = (crewMemberId: string) => `/v1/crew-members/${encodeURIComponent(crewMemberId)}/custom-cube`
const SAVE_TIMEOUT_MS = 45_000

function service(): string {
    if (!SERVICE_ORIGIN) throw new ServiceCallError('Crew Cubed is not reachable from this app.', null)
    return SERVICE_ORIGIN
}

// The hub's list shows its picture at the next read.
export async function saveCustomCube(caller: ServiceCaller, crewMemberId: string, cube: CustomCube): Promise<void> {
    const { code, image } = await callService(service(), caller, wearerPath(crewMemberId), savedCustomCubeSchema, { method: 'PUT', body: { code: customCubeCode(cube) }, timeoutMs: SAVE_TIMEOUT_MS })
    rememberCustomCubes({ [image.id]: code })
}

export const takeOffCustomCube = (caller: ServiceCaller, crewMemberId: string): Promise<void> => callService(service(), caller, wearerPath(crewMemberId), null, { method: 'DELETE', timeoutMs: SAVE_TIMEOUT_MS })

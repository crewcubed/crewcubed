import { customCubeCodeWorn, customCubeOf, pickHidesPicture, type BoardAgent, type CustomCubeCodes } from '@rerun/contracts'
import { useMemo, type ReactNode } from 'react'

import { fetchBoard } from '@/api/board'
import { useAuth } from '@/auth/AuthProvider'
import { environment } from '@/config/environment'
import { BuddyLooksProvider } from '@/components/buddy/looks'
import { pictureAddress } from '@/components/buddy/picture'
import type { BuddyLook } from '@/components/buddy/look'
import { useCustomCubeCodes, useLearnCustomCubes } from '@/data/custom-cubes' // [CREW-CUBED] custom cubes
import { useHub } from '@/data/hub-store'
import { cachedBoard } from '@/data/local-cache'
import { useStickerIcons } from '@/data/sticker-icons'
import { boardKey } from '@/data/useBoard'
import { useTemplateCubes } from '@/data/useTemplateCubes' // [CREW-CUBED] template cubes

function lookOf({ look }: BoardAgent, icons: ReadonlyMap<string, string | null>, codes: CustomCubeCodes): BuddyLook | null {
    if (!look) return null
    const { sticker, image, upload: _upload, ...worn } = look
    const picture = pickHidesPicture(look) ? undefined : pictureAddress(image?.url, environment.apiUrl) // [CREW-CUBED] a picked cube over a library picture
    const customCube = picture ? customCubeOf(customCubeCodeWorn(look, codes)) : null
    const rest: BuddyLook = picture ? { ...worn, picture, ...(customCube && { customCube }) } : worn
    if (!sticker) return rest
    if (sticker.kind !== 'icon') return { ...rest, sticker }
    const svg = icons.get(sticker.icon)
    return svg ? { ...rest, sticker: { kind: 'icon', svg } } : rest
}

// Every buddy of the app wears the look its coworker was given, or the picture it wears on the web.
// It only listens to the board the Home reads, and asks the hub for nothing but the icons its stickers name.
export function CoworkerLooks({ children }: { children: ReactNode }) {
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const caller = accessToken && workspaceId ? { accessToken, workspaceId } : null
    const persisted = useMemo(() => (workspaceId === undefined ? undefined : cachedBoard(workspaceId)), [workspaceId])
    const board = useHub(caller ? boardKey(caller.workspaceId) : null, () => fetchBoard(caller!), { persisted, freshFor: Infinity, foreground: false })
    const agents = board.value?.agents
    useTemplateCubes(caller, agents, board.fresh) // [CREW-CUBED] template cubes
    const codes = useCustomCubeCodes()
    useLearnCustomCubes(caller, agents)
    const iconNames = useMemo(() => [...new Set(agents?.flatMap(agent => (agent.look?.sticker?.kind === 'icon' ? [agent.look.sticker.icon] : [])) ?? [])].sort(), [agents])
    const icons = useStickerIcons(iconNames, caller, board.fresh && !board.failed)
    const looks = useMemo(
        () =>
            new Map(
                agents?.flatMap(agent => {
                    const look = lookOf(agent, icons, codes)
                    return look ? [[agent.id, look] as const] : []
                }) ?? []
            ),
        [agents, icons, codes]
    )
    return <BuddyLooksProvider looks={looks}>{children}</BuddyLooksProvider>
}

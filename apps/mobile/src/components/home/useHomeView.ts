// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Which view Home shows, Conversation or Crew HQ (docs/crew-cubed/crew-hq.md, "Phone stage"): remembered
// per device and workspace, as the pinned faces are. A new install starts in Conversation.

import { Directory, File, Paths } from 'expo-file-system'
import { useCallback, useSyncExternalStore } from 'react'

import { useAuth } from '@/auth/AuthProvider'

export type HomeView = 'conversation' | 'crew-hq'

const folder = () => new Directory(Paths.document, 'home-view')
const fileOf = (workspaceId: number) => new File(folder(), `${workspaceId}.json`)

const memory = new Map<number, HomeView>()
const listeners = new Set<() => void>()

function read(workspaceId: number): HomeView {
    const known = memory.get(workspaceId)
    if (known) return known
    let view: HomeView = 'conversation'
    try {
        const file = fileOf(workspaceId)
        if (file.exists && JSON.parse(file.textSync()) === 'crew-hq') view = 'crew-hq'
    } catch {}
    memory.set(workspaceId, view)
    return view
}

function write(workspaceId: number, view: HomeView) {
    memory.set(workspaceId, view)
    try {
        folder().create({ intermediates: true, idempotent: true })
        fileOf(workspaceId).write(JSON.stringify(view))
    } catch {}
    for (const listener of listeners) listener()
}

export function useHomeView(): [HomeView, (view: HomeView) => void] {
    const { me } = useAuth()
    const workspaceId = me?.workspace.id
    const view = useSyncExternalStore(
        listener => {
            listeners.add(listener)
            return () => listeners.delete(listener)
        },
        () => (workspaceId === undefined ? 'conversation' : read(workspaceId))
    )
    const choose = useCallback((next: HomeView) => workspaceId !== undefined && write(workspaceId, next), [workspaceId])
    return [view, choose]
}

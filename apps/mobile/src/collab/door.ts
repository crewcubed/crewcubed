// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Lets whoever is signed in here into Crew Collab (the rules are crew-cubed-collab.ts in @rerun/contracts). The app
// itself shows Collab the access token; the page never sees it. Without an address nothing here runs.
import { collabProof, createCollabDoor, type CollabProof, type CollabScreen } from '@rerun/contracts'
import { useEffect, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

import { useAuth } from '@/auth/AuthProvider'
import { COLLAB_ORIGIN } from '@/config/crew-cubed-collab'

// A name, the same in every language.
export const COLLAB_NAME = 'Crew Collab'

type CollabState = { allowed: boolean; screen: CollabScreen }

let state: CollabState = { allowed: false, screen: { kind: 'closed' } }
let proof: CollabProof | null = null
const listeners = new Set<() => void>()

function set(next: Partial<CollabState>): void {
    state = { ...state, ...next }
    for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

export const collabDoor = COLLAB_ORIGIN
    ? createCollabDoor({
          origin: COLLAB_ORIGIN,
          send: (url, init) => fetch(url, init),
          proof: async () => proof,
          onAllowed: allowed => set({ allowed }),
          onScreen: screen => set({ screen }),
      })
    : null

export function useCollabState(): CollabState {
    return useSyncExternalStore(subscribe, () => state)
}

function show(next: CollabProof | null): void {
    proof = next
    void collabDoor?.check()
}

// Whether the person signed in may use Collab, asked and kept up for as long as the tabs are there: they leave
// with the sign-in, which closes Collab too.
export function useCollabDoor(): boolean {
    const { session, me } = useAuth()
    const accessToken = session?.access_token ?? null
    const workspace = me ? String(me.workspace.id) : null

    useEffect(() => {
        if (collabDoor) show(collabProof(accessToken, workspace))
    }, [accessToken, workspace])

    useEffect(() => {
        const door = collabDoor
        if (!door) return
        const front = AppState.addEventListener('change', next => {
            if (next === 'active') void door.front()
        })
        return () => {
            front.remove()
            show(null)
        }
    }, [])

    return useCollabState().allowed
}

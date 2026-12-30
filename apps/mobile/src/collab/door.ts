// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Lets whoever is signed in here into Crew Collab (the rules are crew-cubed-collab.ts in @rerun/contracts). The app
// itself shows Collab the access token; the page never sees it. Without an address nothing here runs.
import { bestEffort, collabProof, createCollabDoor, type CollabProof, type CollabScreen } from '@rerun/contracts'
import * as SecureStore from 'expo-secure-store'
import { useEffect, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

import { useAuth } from '@/auth/AuthProvider'
import { KEYCHAIN } from '@/auth/secure-storage'
import { COLLAB_ORIGIN } from '@/config/crew-cubed-collab'

// A name, the same in every language.
export const COLLAB_NAME = 'Crew Collab'

let screen: CollabScreen = { kind: 'closed' }
let proof: CollabProof | null = null
const listeners = new Set<() => void>()

// Who may use Collab, and where, as Collab last said. A tab that comes or goes starts every other tab over, so the
// app opens with the tabs it had: only an answer that differs changes them.
const KEY = 'crewcubed.collab-people'
let people: Set<string> | null = null

function known(): Set<string> {
    if (people) return people
    try {
        const stored: unknown = JSON.parse(SecureStore.getItem(KEY, KEYCHAIN) ?? '[]')
        people = new Set(Array.isArray(stored) ? stored.filter((one): one is string => typeof one === 'string') : [])
    } catch {
        // A phone that is still locked, or a list nobody can read: Collab says it again.
        return new Set()
    }
    return people
}

function note(name: string, allowed: boolean): void {
    const next = known()
    if (next.has(name) === allowed) return
    if (allowed) next.add(name)
    else next.delete(name)
    people = next
    changed()
    bestEffort(SecureStore.setItemAsync(KEY, JSON.stringify([...next]), KEYCHAIN), 'mobile.collab.people')
}

function changed(): void {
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
          onAllowed: () => {},
          onAnswer: (by, allowed) => note(`${by.person} ${by.workspace}`, allowed),
          onScreen: next => {
              screen = next
              changed()
          },
      })
    : null

export function useCollabScreen(): CollabScreen {
    return useSyncExternalStore(subscribe, () => screen)
}

// Whether the person signed in may use Collab in the open workspace.
export function useMayCollab(): boolean {
    const { me } = useAuth()
    const name = me && collabDoor ? `${me.user.id} ${me.workspace.id}` : null
    return useSyncExternalStore(subscribe, () => name !== null && known().has(name))
}

function show(next: CollabProof | null): void {
    proof = next
    void collabDoor?.check()
}

// A phone's tab bar holds five: iOS puts the rest under More, Android stops. Where all the others are there, Collab
// takes the place of the Vault, which then opens from Preferences.
export function useVaultGivesWay(): boolean {
    const features = useAuth().me?.workspace.features
    return useMayCollab() && features?.brain !== false && features?.vault !== false
}

// The same as useMayCollab, asked and kept up for as long as the tabs are there: they leave with the sign-in, which closes Collab too.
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

    return useMayCollab()
}

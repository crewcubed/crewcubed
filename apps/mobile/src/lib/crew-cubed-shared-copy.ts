// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The page of a share link (crewcubed.com/s/<code>) opens the app on crewcubed://share/<code>. Opened while
// signed out, the router would send it to the sign-in and lose it, so the link waits here and opens once
// the person is in (docs/crew-cubed/designs/own-add-a-copy.md).
import type { Href } from 'expo-router'
import { useCallback, useSyncExternalStore } from 'react'

import { APP_SCHEME } from '@/config/brand'

const SHARE_LINK = new RegExp(`^(?:${APP_SCHEME}:\\/)?\\/share\\/([A-Za-z0-9]{32})\\/?$`)

type HeldShare = { code: string; href: Href }

let held: HeldShare | null = null
const listeners = new Set<() => void>()

function publish(next: HeldShare | null) {
    held = next
    listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

export function holdSharedCopy(path: string): boolean {
    const code = SHARE_LINK.exec(path)?.[1]
    if (!code) return false
    publish({ code, href: { pathname: '/share/[code]', params: { code } } })
    return true
}

export function useSharedCopyTarget(): { href: Href | null; opened: () => void } {
    const target = useSyncExternalStore(subscribe, () => held)
    const code = target?.code
    const opened = useCallback(() => {
        if (held?.code === code) publish(null)
    }, [code])
    return { href: target?.href ?? null, opened }
}

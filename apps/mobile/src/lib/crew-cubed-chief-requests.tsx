// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Watches for what Chief asks an admin to approve and opens its sheet (app/chief-requests.tsx,
// docs/crew-cubed/designs/chief-approvals.md). Only an admin's app asks, only while it is on screen: often while a Crew
// Member runs, since Chief's own call is held while he waits, and seldom otherwise.
import { router, usePathname } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

import { isAdminRole } from '@/auth/access'
import { useAuth } from '@/auth/AuthProvider'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'
import { fetchChiefRequests } from '@/data/crew-cubed-service'
import { useInbox } from '@/data/InboxProvider'
import { quietScreen } from '@/lib/quiet-screen'

export const PACE = { running: 5_000, quiet: 2 * 60_000 } as const

const putOff = new Set<string>()

// Opened once for these, answered or not: the sheet does not open by itself for them again, until a new turn or a return to the app.
export function putOffRequests(ids: readonly string[]): void {
    for (const id of ids) putOff.add(id)
}

export function ChiefRequestsWatch() {
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    if (!SERVICE_ORIGIN || !accessToken || workspaceId === undefined || !isAdminRole(me?.workspace.role)) return null
    return <Watch key={workspaceId} accessToken={accessToken} workspaceId={workspaceId} />
}

function Watch({ accessToken, workspaceId }: { accessToken: string; workspaceId: number }) {
    const pathname = usePathname()
    const inbox = useInbox()
    const running = inbox.state === 'ready' && inbox.running > 0
    const [active, setActive] = useState(() => AppState.currentState === 'active')
    const quiet = useRef(false)

    useEffect(() => {
        quiet.current = quietScreen(pathname)
    }, [pathname])

    useEffect(() => {
        const watching = AppState.addEventListener('change', state => {
            if (state === 'active') putOff.clear()
            setActive(state === 'active')
        })
        return () => watching.remove()
    }, [])

    useEffect(() => {
        if (running) putOff.clear()
    }, [running])

    useEffect(() => {
        if (!active) return
        let current = true
        let timer: ReturnType<typeof setTimeout> | undefined
        const look = async () => {
            const waiting = await fetchChiefRequests({ accessToken, workspaceId }).then(
                list => list.requests.map(request => request.id),
                () => [],
            )
            if (!current) return
            if (quiet.current && waiting.some(id => !putOff.has(id))) {
                putOffRequests(waiting)
                router.push('/chief-requests')
            }
            timer = setTimeout(() => void look(), running ? PACE.running : PACE.quiet)
        }
        void look()
        return () => {
            current = false
            clearTimeout(timer)
        }
    }, [accessToken, workspaceId, running, active])

    return null
}

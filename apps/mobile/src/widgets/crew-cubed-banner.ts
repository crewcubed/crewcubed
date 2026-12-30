// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Live Activity (the Live Update on Android) starts only where a push can end it, and was only tried
// when the app opened or the crew changed: notifications turned on in between showed nothing until then.
import { useEffect, type RefObject } from 'react'
import { AppState } from 'react-native'

import { pushSyncSnapshot, subscribePushSync } from '@/notifications/push'

import type { CrewWidgetProps } from './crew-props'
import { endCrewActivity, syncCrewActivity } from './live-activity'

let queue: Promise<void> = Promise.resolve()

// One after the other: two at once would each see no banner and start their own.
export function sendCrewActivity(props: CrewWidgetProps): Promise<void> {
    queue = queue.then(() => syncCrewActivity(props)).catch(() => {})
    return queue
}

// The workspace the widgets and the banner show, for as long as the app runs: the Home leaves while another one loads.
let shown: number | null = null

// On a switch the banner of the workspace left goes at once: ended as usual, it would close on that crew, and stay on the
// lock screen for hours. True when the new crew must show now, before its faces are drawn.
export function leftWorkspace(workspaceId: number | null): boolean {
    if (workspaceId === null || workspaceId === shown) return false
    const switched = shown !== null
    shown = workspaceId
    if (switched) queue = queue.then(endCrewActivity).catch(() => {})
    return switched
}

export function useBannerOnPush(crew: RefObject<CrewWidgetProps | null>) {
    useEffect(() => {
        let on = pushSyncSnapshot().on
        let due = false
        // The system's question leaves the app inactive for a moment, and a banner only starts in an active one.
        const send = () => {
            if (!due || AppState.currentState !== 'active' || !crew.current) return
            due = false
            void sendCrewActivity(crew.current)
        }
        const unsubscribe = subscribePushSync(() => {
            const before = on
            on = pushSyncSnapshot().on
            if (on !== before) due = on === true
            send()
        })
        const subscription = AppState.addEventListener('change', send)
        return () => {
            unsubscribe()
            subscription.remove()
        }
    }, [crew])
}

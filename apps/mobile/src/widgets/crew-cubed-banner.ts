// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Live Activity (the Live Update on Android) starts only where a push can end it, and was only tried
// when the app opened or the crew changed: notifications turned on in between showed nothing until then.
import { useEffect, type RefObject } from 'react'
import { AppState } from 'react-native'

import { pushSyncSnapshot, subscribePushSync } from '@/notifications/push'

import type { CrewWidgetProps } from './crew-props'
import { syncCrewActivity } from './live-activity'

let queue: Promise<void> = Promise.resolve()

// One after the other: two at once would each see no banner and start their own.
export function sendCrewActivity(props: CrewWidgetProps): Promise<void> {
    queue = queue.then(() => syncCrewActivity(props)).catch(() => {})
    return queue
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

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// "Hidden" on the phone (docs/crew-cubed/crew-hq.md, "Hidden"): the app is not active, or another screen
// is over Home (Home's `covered` value). The Conversation segment unmounts Crew HQ, so it needs no rule
// here. Reduced motion keeps everyone at their desk without hiding the building.

import { useEffect, useState } from 'react'
import { AppState, type AppStateStatus } from 'react-native'
import { useAnimatedReaction, useReducedMotion, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

export function motionRule(app: AppStateStatus, covered: boolean, reducedMotion: boolean): { hidden: boolean; reducedMotion: boolean } {
    return { hidden: app !== 'active' || covered, reducedMotion }
}

export function useMotionAllowed(covered: SharedValue<boolean> | null): { hidden: boolean; reducedMotion: boolean } {
    const [app, setApp] = useState<AppStateStatus>(() => (AppState.currentState as AppStateStatus | null) ?? 'active')
    const [isCovered, setCovered] = useState(() => covered?.get() ?? false)
    const reducedMotion = useReducedMotion()

    useEffect(() => {
        const subscription = AppState.addEventListener('change', setApp)
        return () => subscription.remove()
    }, [])

    useAnimatedReaction(
        () => covered?.get() ?? false,
        (now, before) => {
            if (now !== before) scheduleOnRN(setCovered, now)
        }
    )

    return motionRule(app, isCovered, reducedMotion)
}

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The sky behind the building, in four phases by the local time (or `?hour=`). One timer waits for the
// next change and is cleared while Crew HQ is hidden; the change is a short cross-fade, none under
// reduced motion.

import { useEffect, useMemo, useState } from 'react'
import { hqSky, type HqSkyPhase } from '@rerun/contracts'
import { clockNow, hourOverride } from './clock'
import city from './art/corporate/city.svg'
import sky from './art/corporate/sky.svg'
import stars from './art/corporate/stars.svg'

const PHASES: readonly HqSkyPhase[] = ['dawn', 'day', 'sunset', 'night']

export function useSkyPhase(hidden: boolean): HqSkyPhase {
    const override = useMemo(() => hourOverride(location.search), [])
    const [phase, setPhase] = useState(() => hqSky(clockNow(override)).phase)
    useEffect(() => {
        if (hidden) return
        const { phase: now, nextChange } = hqSky(clockNow(override))
        setPhase(now)
        if (override !== null) return
        const timer = setTimeout(() => setPhase(hqSky(new Date()).phase), Math.max(1000, nextChange.getTime() - Date.now()))
        return () => clearTimeout(timer)
    }, [hidden, override, phase])
    return phase
}

export function Sky({ phase }: { phase: HqSkyPhase }) {
    return (
        <div className="hq-sky" aria-hidden="true">
            {PHASES.map((each) => (
                <div key={each} className={`hq-sky-layer hq-sky-${each} ${each === phase ? 'is-current' : ''}`}>
                    <img src={each === 'night' ? stars : sky} alt="" className="hq-sky-art" draggable={false} />
                </div>
            ))}
            <div className="hq-city" style={{ backgroundImage: `url("${city}")` }} />
        </div>
    )
}

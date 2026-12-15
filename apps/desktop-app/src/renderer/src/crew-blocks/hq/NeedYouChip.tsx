// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// "N need you", fixed at the top of the view. Each tap goes to the next raised hand in building order;
// a Crew Member who is not drawn is opened instead (its chat beside the chat, else its card).

import { useRef } from 'react'
import { fill, type BlocksStrings } from '../../../../shared/crew-blocks/strings'
import { characterDomId } from './Character'

type Props = { waiting: readonly string[]; strings: BlocksStrings; reducedMotion: boolean; onOpen(id: string): void }

export function NeedYouChip({ waiting, strings, reducedMotion, onOpen }: Props) {
    const next = useRef(0)
    if (waiting.length === 0) return null
    const go = () => {
        const id = waiting[next.current % waiting.length]
        next.current += 1
        const drawn = document.getElementById(characterDomId(id))
        if (!drawn) return onOpen(id)
        drawn.scrollIntoView({ block: 'center', inline: 'center', behavior: reducedMotion ? 'auto' : 'smooth' })
        drawn.focus({ preventScroll: true })
    }
    return (
        <button type="button" className="hq-chip" onClick={go}>
            <span className="hq-chip-dot" aria-hidden="true" />
            {fill(waiting.length === 1 ? strings.needYouChipOne : strings.needYouChip, { n: waiting.length })}
        </button>
    )
}

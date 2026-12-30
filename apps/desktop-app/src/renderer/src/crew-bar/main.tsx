// [CREW-CUBED] Two views. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The bar above the main page: the switch between Conversation view and Crew HQ view.
import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { blocksStrings, type BlocksStrings } from '../../../shared/crew-blocks/strings'
import type { CrewBlocksApi } from '../../../shared/crew-blocks/types'
import type { CrewView, ViewStatus } from '../../../shared/crew-blocks/views'
import '../styles.css'
import './bar.css'

declare global {
    interface Window {
        crewBlocks?: CrewBlocksApi
    }
}

function useDark(): void {
    const media = useMemo(() => matchMedia('(prefers-color-scheme: dark)'), [])
    useEffect(() => {
        const apply = () => void document.documentElement.classList.toggle('dark', media.matches)
        apply()
        media.addEventListener('change', apply)
        return () => media.removeEventListener('change', apply)
    }, [media])
}

function Bar() {
    const api = window.crewBlocks
    const [strings, setStrings] = useState<BlocksStrings>(blocksStrings(navigator.language))
    const [status, setStatus] = useState<ViewStatus>({ view: 'conversation', split: false })
    useDark()

    useEffect(() => {
        if (!api) return
        void api.locale().then((locale) => {
            setStrings(blocksStrings(locale))
            document.documentElement.lang = locale
        })
        void api.view().then(setStatus)
        return api.onView(setStatus)
    }, [api])

    const segments: { view: CrewView; label: string }[] = [
        { view: 'conversation', label: strings.viewConversation },
        { view: 'board', label: strings.viewCampus },
        ...(status.collab ? [{ view: 'collab' as const, label: strings.viewCollab }] : []),
    ]
    return (
        <div className="crew-bar">
            <div className="crew-bar-switch" role="group" aria-label={strings.viewSwitch}>
                {segments.map(({ view, label }) => (
                    <button key={view} type="button" className="crew-bar-segment" aria-pressed={status.view === view} onClick={() => api?.setView(view)}>
                        {label}
                    </button>
                ))}
            </div>
        </div>
    )
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Bar />
    </StrictMode>,
)

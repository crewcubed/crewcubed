// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { blocksStrings, type BlocksStrings } from '../../../shared/crew-blocks/strings'
import type { CrewBlocksApi, Handoff, Snapshot, WindowStatus } from '../../../shared/crew-blocks/types'
import { actionsFor, destinationOf, type Action } from '../../../shared/crew-blocks/actions'
import type { ViewStatus } from '../../../shared/crew-blocks/views'
import { AgentCard } from './AgentCard'
import { BuildingCard } from './BuildingCard'
import { CampusList } from './CampusList'
import { FinishPanel, type Finishing } from './FinishPanel'
import { labelsFrom, loadLabels, type Labels } from './labels'
import { Building } from './hq/Building'
import { hqListFrom } from './hq/list'
import chiefPicture from './chief.png'
import '../styles.css'
import './campus.css'

declare global {
    interface Window {
        crewBlocks?: CrewBlocksApi
    }
}

function useDark(): void {
    const requested = useMemo(() => new URLSearchParams(location.search).get('theme'), [])
    const media = useMemo(() => matchMedia('(prefers-color-scheme: dark)'), [])
    const [dark, setDark] = useState(requested ? requested === 'dark' : media.matches)
    useEffect(() => {
        if (requested) return
        const change = () => setDark(media.matches)
        media.addEventListener('change', change)
        return () => media.removeEventListener('change', change)
    }, [media, requested])
    useEffect(() => void document.documentElement.classList.toggle('dark', dark), [dark])
}

function useReducedMotion(): boolean {
    const media = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), [])
    const [reduced, setReduced] = useState(media.matches)
    useEffect(() => {
        const change = () => setReduced(media.matches)
        media.addEventListener('change', change)
        return () => media.removeEventListener('change', change)
    }, [media])
    return reduced
}

function useNarrow(): boolean {
    const media = useMemo(() => matchMedia('(max-width: 767px)'), [])
    const [narrow, setNarrow] = useState(media.matches)
    useEffect(() => {
        const change = () => setNarrow(media.matches)
        media.addEventListener('change', change)
        return () => media.removeEventListener('change', change)
    }, [media])
    return narrow
}

function Campus() {
    const api = window.crewBlocks
    const [strings, setStrings] = useState<BlocksStrings>(blocksStrings(navigator.language))
    const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
    const [status, setStatus] = useState<WindowStatus>({ state: document.hidden ? 'hidden' : 'front', onBattery: false })
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [viewStatus, setViewStatus] = useState<ViewStatus>({ view: 'conversation', split: false })
    // Beside the chat, picking a Crew Member opens its chat there and Crew HQ stays.
    const beside = viewStatus.split
    const [listOpen, setListOpen] = useState(false)
    // There the chat's own list of coworkers is the list: Crew HQ is the building alone.
    const townOnly = beside
    const [pageHidden, setPageHidden] = useState(document.hidden)
    const narrow = useNarrow()
    const [handoffs, setHandoffs] = useState<Handoff[]>([])
    const [labels, setLabels] = useState<Labels>(() => labelsFrom({}))
    const [deptId, setDeptId] = useState<string | null>(null)
    const [finishing, setFinishing] = useState<Finishing | null>(null)
    useDark()
    const reducedMotion = useReducedMotion()

    useEffect(() => {
        const change = () => setPageHidden(document.hidden)
        document.addEventListener('visibilitychange', change)
        return () => document.removeEventListener('visibilitychange', change)
    }, [])
    const hidden = status.state === 'hidden' || pageHidden || viewStatus.view === 'conversation'

    useEffect(() => {
        if (!api) return
        void api.locale().then((locale) => {
            setStrings(blocksStrings(locale))
            document.documentElement.lang = locale
            void loadLabels(locale).then(setLabels)
        })
        void api.snapshot().then((first) => setSnapshot((current) => current ?? first))
        void api.view().then(setViewStatus)
        void api.windowStatus().then((current) => current && setStatus(current))
        const offs = [api.onSnapshot(setSnapshot), api.onHandoffs(setHandoffs), api.onWindowStatus(setStatus), api.onView(setViewStatus)]
        return () => offs.forEach((off) => off())
    }, [api])

    useEffect(() => {
        document.title = strings.title
    }, [strings])

    const list = useMemo(() => hqListFrom(snapshot, strings, chiefPicture), [snapshot, strings])
    const selected = selectedId ? (list.agents.get(selectedId) ?? null) : null

    // Where focus goes back to when the cards close: what opened the agent or building card, or the
    // Finish panel when it opened on its own (New Box); a panel opened from a card keeps the card's.
    const opener = useRef<HTMLElement | null>(null)
    const cardOpen = useRef(false)
    const remember = useCallback((keep: boolean) => {
        if (keep && cardOpen.current) return
        opener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null
    }, [])
    const openDept = useCallback(
        (id: string) => {
            remember(false)
            setListOpen(false)
            setFinishing(null)
            setSelectedId(null)
            setDeptId(id)
        },
        [remember],
    )
    const select = useCallback(
        (agentId: string) => {
            remember(false)
            setFinishing(null)
            setDeptId(null)
            setSelectedId(agentId)
            setListOpen(false)
            if (beside) api?.openAgent(agentId)
        },
        [api, beside, remember],
    )

    const hubLine = !snapshot ? strings.loading : snapshot.note === 'signed-out' ? strings.signedOut : snapshot.note === 'no-workspace' ? strings.noWorkspace : snapshot.note === 'unreachable' ? strings.unreachable : null
    const lines = [hubLine].filter((text): text is string => !!text)
    const dept = deptId ? list.depts.get(deptId) : undefined
    const finish = (action: Action, name: string, agentId: string | null) => {
        remember(true)
        setListOpen(false)
        setFinishing({ action, name, agentId })
    }
    const anyCard = !!(finishing || dept || selected)
    cardOpen.current = anyCard
    useEffect(() => {
        if (anyCard || !opener.current) return
        const back = opener.current
        opener.current = null
        const target = back.isConnected && !back.closest('[inert]') ? back : document.querySelector<HTMLElement>('.campus-toggle')
        target?.focus()
    }, [anyCard])
    // A snapshot may remove what is open (deleted or moved in the main app): close it rather than keep a ghost.
    useEffect(() => {
        if (selectedId && !list.agents.has(selectedId)) setSelectedId(null)
        if (deptId && !list.depts.has(deptId)) setDeptId(null)
        if (finishing?.agentId && !list.agents.has(finishing.agentId)) setFinishing(null)
    }, [list, selectedId, deptId, finishing])
    const card = finishing ? (
        <FinishPanel
            finishing={finishing}
            labels={labels}
            strings={strings}
            onGo={() => {
                api?.takeMeThere(destinationOf(finishing.action, finishing.agentId))
                setFinishing(null)
                setDeptId(null)
            }}
            onCancel={() => setFinishing(null)}
        />
    ) : dept ? (
        <BuildingCard label={dept.label} labels={labels} strings={strings} onAction={(action) => finish(action, dept.hubName, null)} onClose={() => setDeptId(null)} />
    ) : selected ? (
        <AgentCard agent={selected} labels={labels} strings={strings} onOpen={beside ? null : (agentId) => api?.openAgent(agentId)} onAction={(action) => finish(action, selected.name, selected.id)} onClose={() => setSelectedId(null)} />
    ) : null

    return (
        <main className="flex h-full flex-col bg-background text-foreground">
            {beside ? (
                <Divider label={strings.divider} onDrag={(screenX, done) => api?.dragDivider(screenX, done)} />
            ) : (
                <div className="campus-topbar">
                    <button type="button" className="campus-button campus-button-small" onClick={() => api?.takeMeThere({ kind: 'box' })}>
                        ← {strings.backToChat}
                    </button>
                </div>
            )}
            <div className={`campus relative min-h-0 flex-1 ${listOpen ? 'list-open' : ''} ${townOnly ? 'town-only' : ''}`}>
                <div className="campus-stage">
                    <Building snapshot={snapshot} list={list} strings={strings} chiefPicture={chiefPicture} hidden={hidden} behind={status.state === 'behind'} onBattery={status.onBattery} handoffs={handoffs} reducedMotion={reducedMotion} onAgent={select} onDept={openDept} />
                    {card}
                </div>
                {!townOnly && (
                    <>
                        <button type="button" className="campus-toggle campus-button" aria-expanded={listOpen} onClick={() => setListOpen((open) => !open)}>
                            {listOpen ? strings.hideList : strings.showList}
                        </button>
                        <aside className="campus-panel" aria-label={strings.agents} inert={narrow && !listOpen}>
                            <CampusList buildings={list.buildings} agents={list.agents} strings={strings} selectedId={selectedId} handoffs={handoffs} pending={snapshot?.pending ?? 0} newBoxLabel={labels.newBox} boxMoreLabel={labels.boxMore} onSelect={select} onBuildingMenu={openDept} onNewBox={() => finish(actionsFor('town')[0], '', null)} />
                        </aside>
                    </>
                )}
            </div>
            {lines.length > 0 && (
                <p role="status" className="campus-line">
                    {lines.join(' ')}
                </p>
            )}
        </main>
    )
}

function Divider({ label, onDrag }: { label: string; onDrag(screenX: number, done: boolean): void }) {
    const dragging = useRef(false)
    return (
        <div
            role="separator"
            aria-orientation="vertical"
            aria-label={label}
            className="campus-divider"
            onPointerDown={(event) => {
                dragging.current = true
                event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => dragging.current && onDrag(event.screenX, false)}
            onPointerUp={(event) => {
                if (!dragging.current) return
                dragging.current = false
                onDrag(event.screenX, true)
            }}
            onPointerCancel={() => (dragging.current = false)}
        />
    )
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Campus />
    </StrictMode>,
)

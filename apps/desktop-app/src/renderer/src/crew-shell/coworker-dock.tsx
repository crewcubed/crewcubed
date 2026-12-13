// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The coworker dock on an organization's server: a rail of buddies on the edge of the screen, with
// what each is doing, and an inbox of the notes the main window publishes. Clicks open them in the
// main window; the right-click menu is Rerun's own.

import type { CoworkerDockCoworker, CoworkerDockNote, CoworkerDockRect, CoworkerDockView } from '@rerun/contracts'
import { AgentBuddy, BuddyLooksProvider } from '@rerun/ui/iso-grid'
import { CountPip } from '@rerun/ui/primitives'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { crewShellStrings, fill } from '../../../shared/crew-shell/strings'
import { mount } from '../mount'
import { crewShell, looksOf } from './shell'

const words = crewShellStrings().dock
const MARGIN = 40

function labelOf(coworker: CoworkerDockCoworker): string {
    const name = coworker.name
    if (coworker.mood === 'waiting') return fill(words.waiting, { name })
    if (coworker.mood === 'working') return fill(words.working, { name })
    if (coworker.mood === 'error') return fill(words.error, { name })
    return fill(words.idle, { name })
}

function rectOf(element: HTMLElement | null): CoworkerDockRect[] {
    if (!element) return []
    const { x, y, width, height } = element.getBoundingClientRect()
    return [{ x, y, width, height }]
}

function Buddy({ coworker, side, onOpen, onMenu }: { coworker: CoworkerDockCoworker; side: 'left' | 'right'; onOpen: () => void; onMenu: (event: MouseEvent) => void }) {
    const label = labelOf(coworker)
    return (
        <div className="group relative">
            <button type="button" aria-label={label} onClick={onOpen} onContextMenu={onMenu} className="relative flex size-11 items-center justify-center rounded-xl hover:bg-foreground/10 focus-visible:bg-foreground/10 focus-visible:outline-none">
                <AgentBuddy agentId={coworker.id} mood={coworker.mood} size={36} facing={side === 'right' ? 'left' : 'right'} closesEyesAtRest />
                <CountPip count={coworker.pending} className="absolute -top-0.5 -right-0.5" />
                {coworker.mood === 'error' ? <span aria-hidden className="absolute bottom-1 left-1 size-2 rounded-full bg-destructive ring-2 ring-popover" /> : null}
            </button>
            <span
                role="tooltip"
                className={`pointer-events-none absolute top-1/2 z-10 max-w-56 -translate-y-1/2 truncate rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${side === 'right' ? 'right-full mr-2' : 'left-full ml-2'}`}
            >
                {label}
                {coworker.activity?.line ? <span className="block truncate opacity-75">{coworker.activity.line}</span> : null}
            </span>
        </div>
    )
}

function Inbox({ notes, names, onOpen, onRead }: { notes: CoworkerDockNote[]; names: Map<string, string>; onOpen: (id: string) => void; onRead: (id: string) => void }) {
    return (
        <div className="flex max-h-full flex-col overflow-hidden">
            <p className="px-3 pt-3 pb-1 text-xs font-semibold text-muted-foreground">{words.inbox}</p>
            {notes.length === 0 ? <p className="px-3 pb-3 text-sm text-muted-foreground">{words.inboxEmpty}</p> : null}
            <ul className="min-h-0 overflow-y-auto px-1.5 pb-1.5">
                {notes.map((note) => (
                    <li key={note.id} className="group flex items-start gap-1 rounded-lg hover:bg-foreground/5">
                        <button type="button" onClick={() => onOpen(note.id)} className="flex min-w-0 flex-1 items-start gap-2 p-2 text-start focus-visible:outline-none">
                            <AgentBuddy agentId={note.agentId} size={24} facing="right" animated={false} />
                            <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5 text-xs">
                                    <span className="truncate font-medium">{names.get(note.agentId) ?? ''}</span>
                                    <span className={note.status === 'done' ? 'text-success' : note.status === 'error' ? 'text-destructive' : 'text-attention'}>{words.status[note.status] ?? ''}</span>
                                </span>
                                <span className="block truncate text-sm">{note.title}</span>
                            </span>
                        </button>
                        <button type="button" aria-label={words.markRead} title={words.markRead} onClick={() => onRead(note.id)} className="m-1 rounded-md p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-foreground/10 focus-visible:opacity-100">
                            ×
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    )
}

function Dock() {
    const shell = crewShell()
    const [view, setView] = useState<CoworkerDockView | null>(null)
    const [inboxOpen, setInboxOpen] = useState(false)
    const [hovering, setHovering] = useState(false)
    const rail = useRef<HTMLDivElement>(null)
    const panel = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!shell) return
        void shell.dock.get().then((next) => next && setView(next))
        return shell.dock.onChange(setView)
    }, [shell])

    const coworkers = useMemo(() => view?.state?.coworkers ?? [], [view])
    const notes = useMemo(() => [...(view?.state?.notes ?? [])].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')), [view])
    const looks = useMemo(() => looksOf(coworkers), [coworkers])
    const names = useMemo(() => new Map(coworkers.map((coworker) => [coworker.id, coworker.name])), [coworkers])
    const pending = coworkers.reduce((sum, coworker) => sum + coworker.pending, 0)

    const sendRegions = useCallback(
        (interactive: boolean) => {
            shell?.dock.setRegions(interactive, [...rectOf(rail.current), ...rectOf(panel.current)])
        },
        [shell],
    )

    useLayoutEffect(() => sendRegions(hovering), [hovering, inboxOpen, view, sendRegions])

    useEffect(() => {
        if (!inboxOpen) return
        const close = (event: KeyboardEvent) => event.key === 'Escape' && setInboxOpen(false)
        window.addEventListener('keydown', close)
        return () => window.removeEventListener('keydown', close)
    }, [inboxOpen])

    if (!view?.state) return null
    const side = view.edge
    const position = { top: `${view.y * 100}%`, transform: `translateY(-${view.y * 100}%)`, maxHeight: view.maxHeight ?? undefined }
    const hover = { onPointerEnter: () => setHovering(true), onPointerLeave: () => setHovering(false) }
    const menu = (agentId?: string) => (event: MouseEvent) => {
        event.preventDefault()
        event.stopPropagation()
        shell?.dock.showMenu(agentId)
    }

    return (
        <BuddyLooksProvider looks={looks}>
            <div className="absolute inset-x-0" style={{ top: MARGIN, bottom: MARGIN }}>
                <div className={`absolute flex max-h-full items-start gap-2 ${side === 'right' ? 'right-2 flex-row-reverse' : 'left-2'}`} style={position}>
                    {view.collapsed ? (
                        <div ref={rail} {...hover}>
                            <button type="button" aria-label={words.expand} title={words.expand} onClick={() => shell?.dock.setCollapsed(false)} onContextMenu={menu()} className="relative flex h-14 w-5 items-center justify-center rounded-full border border-border/60 bg-popover/85 text-muted-foreground shadow-lg backdrop-blur-xl hover:text-foreground">
                                {side === 'right' ? '‹' : '›'}
                                <CountPip count={pending} className="absolute -top-1.5" />
                            </button>
                        </div>
                    ) : (
                        <>
                            <div ref={rail} {...hover} onContextMenu={menu()} className="flex max-h-full flex-col items-center gap-1 overflow-y-auto rounded-2xl border border-border/60 bg-popover/85 p-1.5 shadow-lg backdrop-blur-xl">
                                {coworkers.map((coworker) => (
                                    <Buddy key={coworker.id} coworker={coworker} side={side} onOpen={() => shell?.dock.open(coworker.id)} onMenu={menu(coworker.id)} />
                                ))}
                                <span aria-hidden className="my-0.5 h-px w-7 bg-border" />
                                <button type="button" aria-label={words.inbox} aria-expanded={inboxOpen} title={words.inbox} onClick={() => setInboxOpen((open) => !open)} className={`relative flex size-11 items-center justify-center rounded-xl text-lg hover:bg-foreground/10 ${inboxOpen ? 'bg-foreground/10' : ''}`}>
                                    ✉︎
                                    <CountPip count={notes.length} tone="error" className="absolute -top-0.5 -right-0.5" />
                                </button>
                                {view.state.createBlockedReason ? null : (
                                    <button type="button" aria-label={words.add} title={words.add} onClick={() => shell?.dock.create()} className="flex size-11 items-center justify-center rounded-xl text-xl text-muted-foreground hover:bg-foreground/10 hover:text-foreground">
                                        +
                                    </button>
                                )}
                            </div>
                            {inboxOpen ? (
                                <div ref={panel} {...hover} className="flex max-h-[min(60vh,100%)] w-72 flex-col overflow-hidden rounded-2xl border border-border/60 bg-popover/95 text-popover-foreground shadow-xl backdrop-blur-xl">
                                    <Inbox notes={notes} names={names} onOpen={(id) => shell?.dock.openNote(id)} onRead={(id) => shell?.dock.markRead(id)} />
                                </div>
                            ) : null}
                        </>
                    )}
                </div>
            </div>
        </BuddyLooksProvider>
    )
}

mount(<Dock />)

// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The coworker dock on an organization's server: a rail of buddies on the edge of the screen, with
// what each is doing, and an inbox of the notes the main window publishes. Clicks open them in the
// main window; the right-click menu is Rerun's own.

import { CHIEF_STAR, CHIEF_STAR_COLOUR, messagePreview, type CoworkerDockCoworker, type CoworkerDockNote, type CoworkerDockRect } from '@rerun/contracts'
import { InboxRow, type InboxEntry } from '@rerun/ui/inbox'
import { AgentBuddy, BuddyLooksProvider } from '@rerun/ui/iso-grid'
import { Button, CountPip } from '@rerun/ui/primitives'
import { ArrowRight, ChevronLeft, ChevronRight, GripVertical, Inbox as InboxIcon, Plus, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { pointerOver } from '../../../shared/crew-shell/dock-pointer'
import { crewShellStrings, fill } from '../../../shared/crew-shell/strings'
import { mount } from '../mount'
import { titleOf } from './island-queue'
import { CrewPortraits } from './portraits'
import { crewShell, looksOf } from './shell'
import type { CrewDockView } from '../../../shared/crew-shell/channels'

const words = crewShellStrings().dock
const MARGIN = 40
const SURFACE = 'border border-border/60 bg-popover/90 text-popover-foreground shadow-xl backdrop-blur-xl'

// Glued to the screen's edge: no border on that side, rounded on the other.
const GLUED = {
    xl: { right: 'rounded-l-xl border-r-0', left: 'rounded-r-xl border-l-0' },
    '2xl': { right: 'rounded-l-2xl border-r-0', left: 'rounded-r-2xl border-l-0' },
} as const

function glued(side: 'left' | 'right', round: keyof typeof GLUED): string {
    return GLUED[round][side]
}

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

function Buddy({ coworker, side, chief, onOpen, onMenu }: { coworker: CoworkerDockCoworker; side: 'left' | 'right'; chief: boolean; onOpen: () => void; onMenu: (event: MouseEvent) => void }) {
    const label = chief ? `${labelOf(coworker)} (${words.chiefStar})` : labelOf(coworker)
    return (
        <div className="group relative">
            <button type="button" aria-label={label} onClick={onOpen} onContextMenu={onMenu} className="relative flex size-11 items-center justify-center rounded-xl hover:bg-foreground/10 focus-visible:bg-foreground/10 focus-visible:outline-none">
                <AgentBuddy agentId={coworker.id} mood={coworker.mood} size={36} facing={side === 'right' ? 'left' : 'right'} closesEyesAtRest />
                <CountPip count={coworker.pending} className="absolute -top-0.5 -right-0.5" />
                {chief ? <span aria-hidden className="absolute -top-0.5 -left-0.5 flex size-3.5 items-center justify-center rounded-full text-[9px] leading-none text-white ring-2 ring-popover" style={{ background: CHIEF_STAR_COLOUR }}>{CHIEF_STAR}</span> : null}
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

function entryOf(note: CoworkerDockNote, agentName: string): InboxEntry {
    return { id: note.id, agentId: note.agentId, agentName, status: note.status, title: titleOf(note), message: note.text ? messagePreview(note.text) || null : null, updatedAt: note.updatedAt, count: note.count }
}

// Rerun's "All coworkers" card: the notes newest first, a click opens one, and the app below.
function Inbox({ notes, names, onOpen, onRead, onClose, onOpenApp }: { notes: CoworkerDockNote[]; names: Map<string, string>; onOpen: (id: string) => void; onRead: (id: string) => void; onClose: () => void; onOpenApp: () => void }) {
    return (
        <div className="flex max-h-full min-h-0 flex-col">
            <div className="flex shrink-0 items-center gap-2 py-2 pe-2 ps-3.5">
                <span className="flex-1 truncate text-sm font-medium">{words.allCoworkers}</span>
                <Button size="icon-sm" variant="ghost" aria-label={words.close} title={words.close} onClick={onClose}>
                    <X className="size-3.5" />
                </Button>
            </div>
            {notes.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">{words.nothingWaiting}</p>
            ) : (
                <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain p-1.5 pt-0">
                    {notes.map((note) => (
                        <InboxRow key={note.id} item={entryOf(note, names.get(note.agentId) ?? '')} onOpen={() => onOpen(note.id)} onMarkRead={() => onRead(note.id)} />
                    ))}
                </div>
            )}
            <div className="flex shrink-0 justify-end border-t px-3 py-2">
                <Button size="sm" variant="ghost" onClick={onOpenApp}>
                    {words.openInApp}
                    <ArrowRight className="size-3.5" />
                </Button>
            </div>
        </div>
    )
}

function Dock() {
    const shell = crewShell()
    const [view, setView] = useState<CrewDockView | null>(null)
    const [inboxOpen, setInboxOpen] = useState(false)
    const pointer = useRef<{ x: number; y: number } | null>(null)
    const rail = useRef<HTMLDivElement>(null)
    const panel = useRef<HTMLDivElement>(null)
    const area = useRef<HTMLDivElement>(null)
    const [dragY, setDragY] = useState<number | null>(null)
    const grab = useRef<{ startY: number; from: number; room: number } | null>(null)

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

    const sent = useRef('')
    // Hit-tested from where the pointer is, never from enter and leave events: a card that closes
    // under the pointer never says it was left, and the whole strip would keep the clicks.
    const sendRegions = useCallback(() => {
        const rects = [...rectOf(rail.current), ...rectOf(panel.current)]
        const interactive = grab.current !== null || pointerOver(pointer.current, rects)
        const key = JSON.stringify([interactive, rects])
        if (key === sent.current) return
        sent.current = key
        shell?.dock.setRegions(interactive, rects)
    }, [shell])

    // The window gets the pointer's moves even while it lets the clicks through.
    useEffect(() => {
        const move = (event: globalThis.PointerEvent) => {
            pointer.current = { x: event.clientX, y: event.clientY }
            sendRegions()
        }
        const leave = () => {
            pointer.current = null
            sendRegions()
        }
        window.addEventListener('pointermove', move)
        document.documentElement.addEventListener('pointerleave', leave)
        window.addEventListener('blur', leave)
        return () => {
            window.removeEventListener('pointermove', move)
            document.documentElement.removeEventListener('pointerleave', leave)
            window.removeEventListener('blur', leave)
        }
    }, [sendRegions])

    useLayoutEffect(sendRegions, [inboxOpen, view, dragY, sendRegions])

    useEffect(() => {
        if (!inboxOpen) return
        const close = (event: KeyboardEvent) => event.key === 'Escape' && setInboxOpen(false)
        window.addEventListener('keydown', close)
        return () => window.removeEventListener('keydown', close)
    }, [inboxOpen])

    if (!view?.state) return null
    const side = view.edge
    const y = dragY ?? view.y
    const position = { top: `${y * 100}%`, transform: `translateY(-${y * 100}%)`, maxHeight: view.maxHeight ?? undefined }
    const onGrab = (event: PointerEvent<HTMLButtonElement>) => {
        const room = (area.current?.clientHeight ?? 0) - (rail.current?.offsetHeight ?? 0)
        if (room <= 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        grab.current = { startY: event.clientY, from: y, room }
    }
    const onDrag = (event: PointerEvent) => {
        const held = grab.current
        if (held) setDragY(Math.min(1, Math.max(0, held.from + (event.clientY - held.startY) / held.room)))
    }
    const onDrop = () => {
        if (grab.current && dragY !== null) shell?.dock.move(dragY)
        grab.current = null
        setDragY(null)
        sendRegions()
    }
    const menu = (agentId?: string) => (event: MouseEvent) => {
        event.preventDefault()
        event.stopPropagation()
        shell?.dock.showMenu(agentId)
    }

    return (
        <CrewPortraits coworkers={coworkers} load={shell ? shell.dock.pictures : null}>
        <BuddyLooksProvider looks={looks}>
            <div ref={area} className="absolute inset-x-0" style={{ top: MARGIN, bottom: MARGIN }}>
                <div className={`absolute flex max-h-full items-start gap-2 ${side === 'right' ? 'right-0 flex-row-reverse' : 'left-0'}`} style={position}>
                    {view.collapsed ? (
                        <div ref={rail}>
                            <button type="button" aria-label={words.expand} title={words.expand} onClick={() => shell?.dock.setCollapsed(false)} onContextMenu={menu()} className={`flex w-6 flex-col items-center gap-1.5 py-3 text-muted-foreground hover:text-foreground ${SURFACE} ${glued(side, 'xl')}`}>
                                {pending > 0 ? <CountPip count={pending} className="ring-0" /> : <span aria-hidden className="size-1.5 rounded-full bg-muted-foreground/40" />}
                                {side === 'right' ? <ChevronLeft aria-hidden className="size-3.5" /> : <ChevronRight aria-hidden className="size-3.5" />}
                            </button>
                        </div>
                    ) : (
                        <>
                            <div ref={rail} onContextMenu={menu()} className={`flex max-h-full min-h-0 flex-col items-center gap-1 px-1 pt-1 pb-1.5 ${SURFACE} ${glued(side, '2xl')}`}>
                                <button type="button" aria-label={words.grip} title={words.grip} onPointerDown={onGrab} onPointerMove={onDrag} onPointerUp={onDrop} onPointerCancel={onDrop} onDoubleClick={() => shell?.dock.setCollapsed(true)} className="flex h-4 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground/60 hover:text-muted-foreground active:cursor-grabbing">
                                    <GripVertical aria-hidden className="size-3.5 rotate-90" />
                                </button>
                                <button type="button" aria-label={words.inbox} aria-expanded={inboxOpen} title={words.inbox} onClick={() => setInboxOpen((open) => !open)} className={`relative flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${inboxOpen ? 'bg-accent text-foreground' : ''}`}>
                                    <InboxIcon aria-hidden className="size-4" />
                                    <CountPip count={pending} className="absolute -top-0.5 -end-0.5 h-3.5 min-w-3.5 text-[9px]" />
                                </button>
                                <span aria-hidden className="my-0.5 h-px w-7 bg-border" />
                                <div className="flex min-h-0 flex-col items-center gap-1 overflow-y-auto overscroll-contain [scrollbar-width:none]">
                                {coworkers.map((coworker) => (
                                    <Buddy key={coworker.id} coworker={coworker} side={side} chief={coworker.id === view?.chiefId} onOpen={() => shell?.dock.open(coworker.id)} onMenu={menu(coworker.id)} />
                                ))}
                                </div>
                                <span aria-hidden className="my-0.5 h-px w-7 bg-border" />
                                {view.state.createBlockedReason ? null : (
                                    <button type="button" aria-label={words.add} title={words.add} onClick={() => shell?.dock.create()} className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                                        <Plus aria-hidden className="size-4" />
                                    </button>
                                )}
                            </div>
                            {inboxOpen ? (
                                <div ref={panel} className="flex max-h-[min(80vh,100%)] w-[22rem] flex-col overflow-hidden rounded-2xl border bg-popover/95 text-popover-foreground shadow-xl backdrop-blur">
                                    <Inbox
                                        notes={notes}
                                        names={names}
                                        onOpen={(id) => {
                                            shell?.dock.openNote(id)
                                            setInboxOpen(false)
                                        }}
                                        onRead={(id) => shell?.dock.markRead(id)}
                                        onClose={() => setInboxOpen(false)}
                                        onOpenApp={() => {
                                            const first = notes[0]?.agentId ?? coworkers[0]?.id
                                            if (first) shell?.dock.open(first)
                                            setInboxOpen(false)
                                        }}
                                    />
                                </div>
                            ) : null}
                        </>
                    )}
                </div>
            </div>
        </BuddyLooksProvider>
        </CrewPortraits>
    )
}

mount(<Dock />)

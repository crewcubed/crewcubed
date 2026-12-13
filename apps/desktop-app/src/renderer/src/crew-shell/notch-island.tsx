// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The island at a Mac's notch on an organization's server: who is at work, and the one request or
// finished run that opens it on its own. It draws what the main window publishes for the dock.

import type { CoworkerDockCoworker, CoworkerDockNote, NotchIslandNotch, NotchIslandView } from '@rerun/contracts'
import { AgentBuddy, BuddyLooksProvider } from '@rerun/ui/iso-grid'
import { Button } from '@rerun/ui/primitives'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { IslandAnswerResult, IslandAsk } from '../../../shared/crew-shell/channels'
import { crewShellStrings, fill } from '../../../shared/crew-shell/strings'
import { mount } from '../mount'
import { crewShell, looksOf } from './shell'

const words = crewShellStrings().island

// A 14-inch MacBook Pro's notch, for a screen whose notch was not measured.
const NOTCH: NotchIslandNotch = { width: 184, height: 32 }
const DONE_SHOWN_MS = 7000
const ROWS_MAX = 5
const REQUEST_STATUSES = new Set(['awaiting_approval', 'awaiting_question'])
const CREW_ORDER: Record<string, number> = { waiting: 0, error: 1, working: 2 }

type Size = { width: number; height: number; radius: number }

function crewOf(coworkers: readonly CoworkerDockCoworker[]): CoworkerDockCoworker[] {
    return coworkers.filter((coworker) => coworker.mood in CREW_ORDER).sort((a, b) => CREW_ORDER[a.mood] - CREW_ORDER[b.mood] || (a.activity?.since ?? '').localeCompare(b.activity?.since ?? ''))
}

const keyOf = (note: CoworkerDockNote) => `${note.id}@${note.updatedAt ?? ''}`
const isRequest = (note: CoworkerDockNote) => REQUEST_STATUSES.has(note.status)
const opensIsland = (note: CoworkerDockNote) => isRequest(note) || note.status === 'done'

// What arrived since the page opened, requests before finished runs; what already waited never opens it.
function useAlert(notes: readonly CoworkerDockNote[] | undefined, held: boolean) {
    const seen = useRef<Set<string> | null>(null)
    const [queue, setQueue] = useState<CoworkerDockNote[]>([])

    useEffect(() => {
        const list = notes ?? []
        if (!seen.current) {
            seen.current = new Set(list.map(keyOf))
            return
        }
        const known = seen.current
        const arrivals = list.filter((note) => opensIsland(note) && !known.has(keyOf(note)))
        for (const note of list) known.add(keyOf(note))
        if (arrivals.length === 0) return
        setQueue((current) => {
            const next = current.filter((entry) => !arrivals.some((note) => note.id === entry.id))
            return [...arrivals.filter(isRequest), ...next.filter(isRequest), ...next.filter((note) => !isRequest(note)), ...arrivals.filter((note) => !isRequest(note))]
        })
    }, [notes])

    const current = useMemo(() => {
        for (const queued of queue) {
            if (!isRequest(queued)) return queued
            const live = notes?.find((note) => note.id === queued.id && isRequest(note))
            if (live) return live
        }
        return null
    }, [notes, queue])

    const dismiss = useCallback((id: string) => setQueue((entries) => entries.filter((entry) => entry.id !== id)), [])

    useEffect(() => {
        if (!current || isRequest(current) || held) return
        const timer = setTimeout(() => dismiss(current.id), DONE_SHOWN_MS)
        return () => clearTimeout(timer)
    }, [current, dismiss, held])

    return { current, dismiss }
}

function Shape({ size, hasNotch, onHover, children }: { size: Size; hasNotch: boolean; onHover: (hovered: boolean) => void; children: ReactNode }) {
    const style: CSSProperties = {
        width: size.width,
        height: size.height,
        borderRadius: hasNotch ? `0 0 ${size.radius}px ${size.radius}px` : size.radius,
        transition: 'width 260ms cubic-bezier(.2,.9,.3,1.1), height 260ms cubic-bezier(.2,.9,.3,1.1), border-radius 260ms',
    }
    return (
        <div
            role="region"
            aria-label={words.working}
            style={style}
            onPointerEnter={() => onHover(true)}
            onPointerLeave={() => onHover(false)}
            className={`dark relative overflow-hidden bg-black text-foreground ${hasNotch ? '' : 'mt-1.5 ring-1 ring-white/10'} ${size.height > 40 ? 'shadow-[0_18px_48px_rgb(0_0_0/0.45)]' : ''}`}
        >
            {children}
        </div>
    )
}

function moodLabel(mood: string): string {
    if (mood === 'waiting') return words.waiting
    if (mood === 'error') return words.error
    return words.working
}

function moodClass(mood: string): string {
    if (mood === 'waiting') return 'text-attention'
    if (mood === 'error') return 'text-destructive'
    return 'text-muted-foreground'
}

function CrewRows({ crew, onOpen, onAsk }: { crew: CoworkerDockCoworker[]; onOpen: (id: string) => void; onAsk: () => void }) {
    return (
        <div className="flex h-full flex-col px-4 pb-3">
            <div className="flex min-h-0 flex-1 flex-col justify-center">
                {crew.length === 0 ? <p className="text-center text-sm text-muted-foreground">{words.nobody}</p> : null}
                {crew.slice(0, ROWS_MAX).map((coworker) => (
                    <button key={coworker.id} type="button" onClick={() => onOpen(coworker.id)} className="flex h-[46px] w-full items-center gap-3 rounded-xl px-2 text-start hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none">
                        <AgentBuddy agentId={coworker.id} mood={coworker.mood} size={28} facing="right" />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{coworker.name}</span>
                            {coworker.activity?.line ? <span className="block truncate text-xs text-muted-foreground">{coworker.activity.line}</span> : null}
                        </span>
                        <span className={`shrink-0 text-xs ${moodClass(coworker.mood)}`}>{moodLabel(coworker.mood)}</span>
                    </button>
                ))}
            </div>
            <div className="flex justify-end">
                <Button size="sm" variant="secondary" onClick={onAsk}>
                    {words.askChief}
                </Button>
            </div>
        </div>
    )
}

function messageOf(result: IslandAnswerResult): string | null {
    if (result === 'answered') return words.answered
    if (result === 'signed-out') return words.signedOut
    if (result === 'failed') return words.failed
    return null
}

function RequestCard({ note, name, onDone }: { note: CoworkerDockNote; name: string; onDone: (open: boolean) => void }) {
    const shell = crewShell()
    const [ask, setAsk] = useState<IslandAsk | null>(null)
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState<string | null>(null)

    useEffect(() => {
        let live = true
        setAsk(null)
        setMessage(null)
        void shell?.island.peek(note.id).then((next) => {
            if (live) setAsk(next)
        })
        return () => {
            live = false
        }
    }, [note.id, note.updatedAt, shell])

    const answer = async (value: string) => {
        if (!shell || busy) return
        setBusy(true)
        const result = await shell.island.answer(note.id, value)
        setBusy(false)
        if (result === 'sent') return onDone(false)
        setMessage(messageOf(result))
        if (result === 'answered') setTimeout(() => onDone(false), 1500)
    }

    const text = ask && ask.kind !== 'open' ? ask.text : (note.text ?? note.title)
    return (
        <div className="flex h-full flex-col gap-2 px-5 pb-4">
            <div className="flex items-center gap-2">
                <AgentBuddy agentId={note.agentId} mood="waiting" size={26} facing="right" />
                <span className="truncate text-sm font-semibold">{name}</span>
                <span className="text-xs text-attention">{words.waiting}</span>
            </div>
            <p className="line-clamp-3 min-h-0 flex-1 text-sm whitespace-pre-line text-foreground/90">{ask === null ? words.reading : text}</p>
            {message ? <p className="text-xs text-warning">{message}</p> : null}
            <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => onDone(false)}>
                    {words.dismiss}
                </Button>
                {ask?.kind === 'approval' ? (
                    <>
                        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void answer('deny')}>
                            {words.deny}
                        </Button>
                        <Button size="sm" disabled={busy} onClick={() => void answer('allow')}>
                            {words.approve}
                        </Button>
                    </>
                ) : null}
                {ask?.kind === 'question'
                    ? ask.options.map((option) => (
                          <Button key={option} size="sm" variant="secondary" disabled={busy} onClick={() => void answer(option)}>
                              {option}
                          </Button>
                      ))
                    : null}
                {ask?.kind === 'open' || message ? (
                    <Button size="sm" onClick={() => onDone(true)}>
                        {words.open}
                    </Button>
                ) : null}
            </div>
        </div>
    )
}

function DoneCard({ note, name, onDone }: { note: CoworkerDockNote; name: string; onDone: (open: boolean) => void }) {
    return (
        <div className="flex h-full items-center gap-3 px-5">
            <AgentBuddy agentId={note.agentId} mood="idle" size={26} facing="right" />
            <button type="button" onClick={() => onDone(true)} className="min-w-0 flex-1 text-start">
                <span className="block truncate text-sm font-semibold">
                    {name} · <span className="text-success">{words.done}</span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">{note.title}</span>
            </button>
            <Button size="sm" variant="ghost" onClick={() => onDone(false)}>
                {words.dismiss}
            </Button>
        </div>
    )
}

function Island() {
    const shell = crewShell()
    const [view, setView] = useState<NotchIslandView | null>(null)
    const [hovered, setHovered] = useState(false)

    useEffect(() => {
        if (!shell) return
        void shell.island.get().then((next) => next && setView(next))
        return shell.island.onChange(setView)
    }, [shell])

    const state = view?.state ?? null
    const coworkers = useMemo(() => state?.coworkers ?? [], [state])
    const crew = useMemo(() => crewOf(coworkers), [coworkers])
    const looks = useMemo(() => looksOf(coworkers), [coworkers])
    const names = useMemo(() => new Map(coworkers.map((coworker) => [coworker.id, coworker.name])), [coworkers])
    const { current, dismiss } = useAlert(state?.notes, hovered)

    const onHover = useCallback(
        (next: boolean) => {
            setHovered(next)
            shell?.island.setInteractive(next)
        },
        [shell],
    )

    if (!state) return null

    const notch = view?.notch ?? NOTCH
    const hasNotch = !!view?.notch
    const restHeight = hasNotch ? notch.height : 28
    const waiting = crew.some((coworker) => coworker.mood === 'waiting')

    const finish = (note: CoworkerDockNote, open: boolean) => {
        dismiss(note.id)
        if (open) shell?.island.openNote(note.id)
        if (note.status === 'done') shell?.island.markRead(note.id)
    }

    let size: Size = { width: notch.width + 92, height: restHeight, radius: hasNotch ? 12 : 14 }
    let body: ReactNode = (
        <div className="flex h-full items-center justify-between px-3" style={{ paddingTop: 0 }}>
            <span className="flex w-10 justify-start">{crew[0] ? <AgentBuddy agentId={crew[0].id} mood={crew[0].mood} size={20} facing="right" animated={false} /> : null}</span>
            <span className={`flex w-10 items-center justify-end gap-1 text-xs font-semibold tabular-nums ${waiting ? 'text-attention' : 'text-muted-foreground'}`} aria-label={fill(words.atWork, { n: crew.length })}>
                {crew.length > 0 ? crew.length : null}
            </span>
        </div>
    )
    if (current && isRequest(current)) {
        size = { width: Math.max(notch.width + 300, 480), height: notch.height + 150, radius: 30 }
        body = <RequestCard note={current} name={names.get(current.agentId) ?? ''} onDone={(open) => finish(current, open)} />
    } else if (current) {
        size = { width: Math.max(notch.width + 220, 400), height: notch.height + 60, radius: 26 }
        body = <DoneCard note={current} name={names.get(current.agentId) ?? ''} onDone={(open) => finish(current, open)} />
    } else if (hovered) {
        size = { width: 460, height: notch.height + 16 + Math.max(Math.min(crew.length, ROWS_MAX), 1) * 46 + 52, radius: 32 }
        body = <CrewRows crew={crew} onOpen={(id) => shell?.island.open(id)} onAsk={() => shell?.island.ask()} />
    }

    const expanded = size.height > restHeight
    return (
        <BuddyLooksProvider looks={looks}>
            <div className="flex h-full w-full justify-center">
                <Shape size={size} hasNotch={hasNotch} onHover={onHover}>
                    <div className="absolute inset-x-0 bottom-0" style={{ top: expanded && hasNotch ? notch.height : 0 }}>
                        {body}
                    </div>
                </Shape>
            </div>
        </BuddyLooksProvider>
    )
}

mount(<Island />)

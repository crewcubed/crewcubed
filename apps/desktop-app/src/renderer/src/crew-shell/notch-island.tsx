// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The island at a Mac's notch on an organization's server, drawn as Rerun's island is
// (apps/ui/components/desktop-shell/notch-island): the crew at work on the wings at rest, one line per
// coworker under the pointer, and the request or finished run that opens it on its own. Springs are CSS
// here (the desktop pages ship without motion), and Chief is a coworker, not an orb. It draws what the
// main window publishes for the dock.

import { parseAccelerator, SHORTCUT_MODIFIERS, type CoworkerDockCoworker, type CoworkerDockNote, type NotchIslandNotch, type NotchIslandView, type ShortcutModifier } from '@rerun/contracts'
import { formatDuration } from '@rerun/i18n/format'
import { AttentionBuddy } from '@rerun/ui/inbox'
import { AgentBuddy, BuddyLooksProvider, type BuddyMood } from '@rerun/ui/iso-grid'
import { Button, CountPip, GlassStatus, Kbd } from '@rerun/ui/primitives'
import { X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { IslandAnswerResult, IslandAsk } from '../../../shared/crew-shell/channels'
import { crewShellStrings, fill } from '../../../shared/crew-shell/strings'
import { mount } from '../mount'
import { CrewPortraits } from './portraits'
import { crewShell, looksOf } from './shell'

const words = crewShellStrings().island

// A 14-inch MacBook Pro's notch, for a screen whose notch was not measured.
const NOTCH: NotchIslandNotch = { width: 184, height: 32 }
const DONE_SHOWN_MS = 7000
const SHOWN_MAX = 3
// A pointer that only crosses the island on its way to the menu bar does not open it.
const OPEN_DELAY_MS = 90
const CLOSE_DELAY_MS = 220
// The concave corners that pour the island into the top edge of the screen, like the notch itself.
const SHOULDER = 8
const SPRING = 'cubic-bezier(.2,.9,.3,1.12)'
const REQUEST_STATUSES = new Set(['awaiting_approval', 'awaiting_question'])
const CREW_STATE: Partial<Record<CoworkerDockCoworker['mood'], CrewState>> = { waiting: 'waiting', error: 'error', working: 'working' }
const CREW_ORDER: Record<CrewState, number> = { waiting: 0, error: 1, working: 2 }
const MAC_KEYS: Record<ShortcutModifier, string> = { Control: '⌃', Alt: '⌥', Shift: '⇧', Command: '⌘', Super: '⌘' }

type CrewState = 'waiting' | 'error' | 'working'
type Member = { id: string; name: string; state: CrewState; line: string; since: string | null }
type Size = { width: number; height: number; radius: number }
type Request = { note: CoworkerDockNote; name: string; status: 'awaiting_approval' | 'awaiting_question'; text: string; options?: string[]; open?: boolean; busy: boolean; message: string | null }

// Whoever waits first, then whoever stopped, then the longest at work.
function crewOf(coworkers: readonly CoworkerDockCoworker[]): Member[] {
    return coworkers
        .flatMap((coworker): Member[] => {
            const state = CREW_STATE[coworker.mood]
            return state ? [{ id: coworker.id, name: coworker.name, state, line: coworker.activity?.line ?? '', since: coworker.activity?.since ?? null }] : []
        })
        .sort((a, b) => CREW_ORDER[a.state] - CREW_ORDER[b.state] || (a.since ?? '').localeCompare(b.since ?? ''))
}

function keycaps(accelerator: string | null | undefined): string | null {
    const shortcut = accelerator ? parseAccelerator(accelerator) : null
    return shortcut ? [...SHORTCUT_MODIFIERS.filter((modifier) => shortcut.modifiers.includes(modifier)).map((modifier) => MAC_KEYS[modifier]), shortcut.key].join('') : null
}

const keyOf = (note: CoworkerDockNote) => `${note.id}@${note.updatedAt ?? ''}`
const isRequest = (note: CoworkerDockNote) => REQUEST_STATUSES.has(note.status)
const opensIsland = (note: CoworkerDockNote) => isRequest(note) || note.status === 'done'

function useNow(intervalMs: number): number {
    const [now, setNow] = useState(() => Date.now())
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), intervalMs)
        return () => clearInterval(id)
    }, [intervalMs])
    return now
}

function useHover() {
    const [hovered, setHovered] = useState(false)
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
    useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
    const change = useCallback((next: boolean) => {
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => setHovered(next), next ? OPEN_DELAY_MS : CLOSE_DELAY_MS)
    }, [])
    return [hovered, change] as const
}

// What arrived since the page opened, requests before finished runs; what already waited never opens it.
function useAlert(notes: readonly CoworkerDockNote[] | undefined, held: boolean) {
    const seen = useRef<Set<string> | null>(null)
    const [queue, setQueue] = useState<CoworkerDockNote[]>([])

    useEffect(() => {
        // Nothing published yet: the first list that comes is what already waited, not what arrived.
        if (!notes) return
        const list = notes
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

function messageOf(result: IslandAnswerResult): string | null {
    if (result === 'answered') return words.answered
    if (result === 'signed-out') return words.signedOut
    if (result === 'failed') return words.failed
    return null
}

// The request as the island shows it: read once from the hub through the main process, then answered there.
function useRequest(note: CoworkerDockNote | null, name: string, onDone: (open: boolean) => void): { request: Request | null; answer: (value: string) => void } {
    const shell = crewShell()
    const [ask, setAsk] = useState<IslandAsk | null>(null)
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState<string | null>(null)
    const id = note && isRequest(note) ? note.id : null
    const updatedAt = note?.updatedAt

    useEffect(() => {
        setAsk(null)
        setMessage(null)
        if (!id) return
        let live = true
        void shell?.island.peek(id).then((next) => live && setAsk(next))
        return () => {
            live = false
        }
    }, [id, updatedAt, shell])

    const answer = useCallback(
        (value: string) => {
            if (!shell || !id || busy) return
            setBusy(true)
            void shell.island.answer(id, value).then((result) => {
                setBusy(false)
                if (result === 'sent') return onDone(false)
                setMessage(messageOf(result))
                if (result === 'answered') setTimeout(() => onDone(false), 1500)
            })
        },
        [shell, id, busy, onDone],
    )

    if (!note || !id) return { request: null, answer }
    const base: Request = { note, name, status: note.status === 'awaiting_question' ? 'awaiting_question' : 'awaiting_approval', text: note.text ?? note.title, busy: busy || ask === null, message }
    if (ask?.kind === 'approval') return { request: { ...base, status: 'awaiting_approval', text: ask.text }, answer }
    if (ask?.kind === 'question') return { request: { ...base, status: 'awaiting_question', text: ask.text, options: ask.options }, answer }
    if (ask?.kind === 'open') return { request: { ...base, open: true }, answer }
    return { request: base, answer }
}

function CrewBuddy({ id, mood, size }: { id: string; mood: BuddyMood; size: number }) {
    return <AgentBuddy agentId={id} mood={mood} size={size} facing="right" />
}

function CrewStateDot({ state }: { state: CrewState }) {
    return <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${state === 'waiting' ? 'bg-attention' : state === 'error' ? 'bg-destructive' : 'animate-pulse bg-info'}`} />
}

// The two sides of the notch, level with the menu bar: what stays visible while the island rests.
function Wings({ gap, height, left, right }: { gap: number; height: number; left?: ReactNode; right?: ReactNode }) {
    return (
        <div className="flex items-center" style={{ height }}>
            <div className="flex min-w-0 flex-1 items-center justify-start gap-1.5 ps-2.5">{left}</div>
            <div aria-hidden className="shrink-0" style={{ width: gap }} />
            <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 pe-3">{right}</div>
        </div>
    )
}

function MiniBuddies({ crew }: { crew: Member[] }) {
    return (
        <span className="mt-1 flex -space-x-1.5">
            {crew.slice(0, 3).map((member) => (
                <span key={member.id} className="rounded-full">
                    <CrewBuddy id={member.id} mood={member.state} size={22} />
                </span>
            ))}
        </span>
    )
}

/** One coworker of the crew on a line: its buddy, its name, what it does now, for how long. */
function CrewMemberRow({ member, now, onOpen }: { member: Member; now: number; onOpen: (member: Member) => void }) {
    return (
        <button type="button" onClick={() => onOpen(member)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-start transition-colors hover:bg-white/8">
            <CrewBuddy id={member.id} mood={member.state} size={30} />
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <span className="truncate">{member.name}</span>
                    <CrewStateDot state={member.state} />
                </span>
                <span className="truncate text-xs text-muted-foreground">{member.line}</span>
            </span>
            {member.since ? <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatDuration(Math.max(0, now - Date.parse(member.since)), 'en')}</span> : null}
        </button>
    )
}

// Looks like a field, opens Quick Ask: the island never takes the keyboard from the app in front.
function AskField({ shortcut, onAsk }: { shortcut: string | null; onAsk: () => void }) {
    return (
        <button type="button" onClick={onAsk} className="flex h-9 w-full items-center gap-2 rounded-full bg-white/8 ps-4 pe-1.5 text-start text-sm text-muted-foreground transition-colors hover:bg-white/12">
            <span className="min-w-0 flex-1 truncate">{words.askChief}</span>
            {shortcut ? <Kbd className="border-white/10 bg-white/8 text-[10px] text-muted-foreground shadow-none">{shortcut}</Kbd> : null}
        </button>
    )
}

/** A request answered in the island: allow or deny, or one of the options, each with its shortcut; or folded away for later. */
function RequestCard({ request, onAnswer, onOpen, onDismiss }: { request: Request; onAnswer: (value: string) => void; onOpen: () => void; onDismiss: () => void }) {
    const busy = request.busy
    return (
        <div className="flex h-full flex-col gap-3 px-4 pt-2 pb-4">
            <div className="flex items-start gap-3">
                <AttentionBuddy agentId={request.note.agentId} status={request.status} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-medium text-foreground">{fill(request.status === 'awaiting_approval' ? words.needsGo : words.asks, { name: request.name })}</span>
                    <p className="line-clamp-2 text-sm whitespace-pre-line text-muted-foreground">{request.text}</p>
                    {request.message ? <p className="text-xs text-warning">{request.message}</p> : null}
                </div>
                <Button variant="ghost" size="icon-xs" aria-label={words.dismiss} title={words.dismiss} onClick={(event) => event.detail <= 1 && onDismiss()} className="-me-1.5 shrink-0 rounded-full text-muted-foreground hover:bg-white/8 hover:text-foreground">
                    <X />
                </Button>
            </div>
            {request.open || request.message ? (
                <div className="mt-auto flex justify-end">
                    <Button size="sm" onClick={onOpen} className="rounded-full">
                        {words.openInApp}
                    </Button>
                </div>
            ) : request.options?.length ? (
                <div className="flex flex-col gap-1">
                    {request.options.map((option, index) => (
                        <button key={option} type="button" disabled={busy} onClick={() => onAnswer(option)} className="flex h-8 items-center gap-2 rounded-xl bg-white/6 px-3 text-start text-sm text-foreground transition-colors hover:bg-white/12">
                            <span className="min-w-0 flex-1 truncate">{option}</span>
                            <Kbd className="border-white/10 bg-white/8 text-[10px] text-muted-foreground shadow-none">⌘{index + 1}</Kbd>
                        </button>
                    ))}
                </div>
            ) : (
                <div className="mt-auto flex justify-end gap-2">
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => onAnswer('deny')} className="rounded-full">
                        {words.deny}
                        <Kbd className="ms-1 border-0 bg-transparent px-0 text-[10px] text-muted-foreground shadow-none">⌘N</Kbd>
                    </Button>
                    <Button size="sm" disabled={busy} onClick={() => onAnswer('allow')} className="rounded-full">
                        {words.allow}
                        <Kbd className="ms-1 border-0 bg-transparent px-0 text-[10px] text-primary-foreground/60 shadow-none">⌘Y</Kbd>
                    </Button>
                </div>
            )}
        </div>
    )
}

function requestHeight(request: Request) {
    return request.options?.length ? 96 + request.options.length * 36 : 116
}

/** A run that ended: who finished what, and a click back to the chat. */
function DoneCard({ note, name, onOpen }: { note: CoworkerDockNote; name: string; onOpen: () => void }) {
    return (
        <button type="button" onClick={onOpen} className="flex h-full w-full items-center gap-3 px-4 pt-1 pb-3 text-start">
            <span className="relative">
                <CrewBuddy id={note.agentId} mood="idle" size={32} />
                <GlassStatus tone="success" size="xs" animated className="absolute -end-1 -bottom-1" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-foreground">{fill(words.finished, { name })}</span>
                <span className="truncate text-xs text-muted-foreground">{note.title}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">{words.clickToOpen}</span>
        </button>
    )
}

/** The black shape fused to the notch: pure black whatever the theme, so it reads as the hardware growing. */
function NotchShell({ size, hasNotch, raised, onHoverChange, children }: { size: Size; hasNotch: boolean; raised: boolean; onHoverChange: (hovered: boolean) => void; children: ReactNode }) {
    const top = hasNotch ? 0 : size.radius
    const style: CSSProperties = {
        width: size.width,
        height: size.height,
        borderRadius: `${top}px ${top}px ${size.radius}px ${size.radius}px`,
        transition: `width 380ms ${SPRING}, height 380ms ${SPRING}, border-radius 380ms ${SPRING}, box-shadow 300ms`,
    }
    return (
        <div role="region" aria-label={words.label} style={style} onPointerEnter={() => onHoverChange(true)} onPointerLeave={() => onHoverChange(false)} className={`dark relative bg-black text-foreground ${raised ? 'shadow-[0_18px_48px_rgb(0_0_0/0.45)]' : ''} ${hasNotch ? '' : 'mt-1.5 ring-1 ring-white/10'}`}>
            {hasNotch ? (
                <>
                    <span aria-hidden style={{ width: SHOULDER, height: SHOULDER }} className="absolute top-0 right-full bg-[radial-gradient(circle_at_0_100%,transparent_7.5px,black_8px)]" />
                    <span aria-hidden style={{ width: SHOULDER, height: SHOULDER }} className="absolute top-0 left-full bg-[radial-gradient(circle_at_100%_100%,transparent_7.5px,black_8px)]" />
                </>
            ) : null}
            <div className="absolute inset-0 overflow-hidden rounded-[inherit]">{children}</div>
        </div>
    )
}

// What the island holds fades out of blur as the shape springs around it.
function Swap({ id, children }: { id: string; children: ReactNode }) {
    return (
        <div key={id} className="crew-island-swap absolute inset-0">
            {children}
        </div>
    )
}

const SWAP_CSS = `@keyframes crew-island-swap { from { opacity: 0; filter: blur(8px); transform: scale(0.96) } to { opacity: 1; filter: blur(0); transform: scale(1) } }
.crew-island-swap { animation: crew-island-swap 240ms ease-out both } @media (prefers-reduced-motion: reduce) { .crew-island-swap { animation: none } }`

// ⌘Y allows, ⌘N denies, ⌘1 to ⌘4 pick an option: read only while the pointer is over the request.
function shortcutAnswer(event: KeyboardEvent, request: Request): string | null {
    if (!event.metaKey || event.altKey || event.ctrlKey) return null
    const key = event.key.toLowerCase()
    if (request.options?.length) {
        const index = Number(/^Digit(\d)$/.exec(event.code)?.[1] ?? key) - 1
        return Number.isInteger(index) && index >= 0 ? (request.options[index] ?? null) : null
    }
    if (request.open) return null
    if (key === 'y') return 'allow'
    if (key === 'n') return 'deny'
    return null
}

function Island() {
    const shell = crewShell()
    const [view, setView] = useState<NotchIslandView | null>(null)
    const [hovered, setHovered] = useHover()
    const [over, setOver] = useState(false)
    const now = useNow(30_000)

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
    const { current, dismiss } = useAlert(state?.notes, over)

    const onHover = useCallback(
        (next: boolean) => {
            setOver(next)
            setHovered(next)
            shell?.island.setInteractive(next)
        },
        [shell, setHovered],
    )

    const finish = useCallback(
        (note: CoworkerDockNote, open: boolean) => {
            dismiss(note.id)
            if (open) shell?.island.openNote(note.id)
            if (note.status === 'done') shell?.island.markRead(note.id)
        },
        [dismiss, shell],
    )
    const finishCurrent = useCallback((open: boolean) => current && finish(current, open), [current, finish])
    const { request, answer } = useRequest(current, current ? (names.get(current.agentId) ?? '') : '', finishCurrent)

    useEffect(() => {
        if (!request || !over) return
        const press = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault()
                if (!event.repeat) finishCurrent(false)
                return
            }
            const value = request.busy ? null : shortcutAnswer(event, request)
            if (!value) return
            event.preventDefault()
            answer(value)
        }
        window.addEventListener('keydown', press)
        return () => window.removeEventListener('keydown', press)
    }, [request, over, answer, finishCurrent])

    if (!state) return null

    const notch = view?.notch ?? NOTCH
    const hasNotch = !!view?.notch
    const gap = hasNotch ? notch.width : 8
    const waiting = crew.filter((member) => member.state === 'waiting').length
    const working = crew.some((member) => member.state === 'working')
    const wings = {
        left: <MiniBuddies crew={crew} />,
        right: waiting > 0 ? <CountPip count={waiting} className="bg-attention text-white ring-black" /> : working ? <CrewStateDot state="working" /> : null,
    }

    let phase: 'rest' | 'open' | 'alert' = 'rest'
    let size: Size = { width: gap + 92, height: hasNotch ? notch.height : 28, radius: hasNotch ? 12 : 14 }
    let body: ReactNode = null
    let bodyKey = 'rest'
    if (request) {
        phase = 'alert'
        bodyKey = request.note.id
        size = { width: 440, height: notch.height + requestHeight(request), radius: 30 }
        body = <RequestCard request={request} onAnswer={answer} onOpen={() => finishCurrent(true)} onDismiss={() => finishCurrent(false)} />
    } else if (current) {
        phase = 'alert'
        bodyKey = current.id
        size = { width: 400, height: notch.height + 56, radius: 26 }
        body = <DoneCard note={current} name={names.get(current.agentId) ?? ''} onOpen={() => finishCurrent(true)} />
    } else if (hovered) {
        phase = 'open'
        bodyKey = 'open'
        const shown = crew.slice(0, SHOWN_MAX)
        size = { width: 460, height: notch.height + 16 + Math.max(shown.length, 1) * 46 + 52, radius: 32 }
        body = (
            <div className="flex flex-col gap-1 px-2.5 pt-1 pb-3">
                {shown.map((member) => (
                    <CrewMemberRow key={member.id} member={member} now={now} onOpen={(chosen) => shell?.island.open(chosen.id)} />
                ))}
                <div className="mt-1 px-1">
                    <AskField shortcut={keycaps(view?.quickAskShortcut)} onAsk={() => shell?.island.ask()} />
                </div>
            </div>
        )
    }

    return (
        <CrewPortraits coworkers={coworkers} load={shell ? shell.island.pictures : null}>
            <BuddyLooksProvider looks={looks}>
                <style>{SWAP_CSS}</style>
                <div className="flex h-full w-full justify-center">
                    <NotchShell size={size} hasNotch={hasNotch} raised={phase !== 'rest'} onHoverChange={onHover}>
                        {/* Laid out at its final width and centred on the notch: the spring uncovers it evenly on both sides. */}
                        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2" style={{ width: size.width }}>
                            <Wings gap={gap} height={hasNotch ? notch.height : 28} left={wings.left} right={wings.right} />
                            {body ? (
                                <div className="absolute inset-x-0 bottom-0" style={{ top: hasNotch ? notch.height : 28 }}>
                                    <Swap id={bodyKey}>{body}</Swap>
                                </div>
                            ) : null}
                        </div>
                    </NotchShell>
                </div>
            </BuddyLooksProvider>
        </CrewPortraits>
    )
}

mount(<Island />)

// [CREW-CUBED] Chief asks an admin. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One request at a time, with everything that would be written, then Approve or Decline
// (docs/crew-cubed/designs/chief-approvals.md). The request on screen never changes under the pointer: another one takes
// its place only once it is answered.
import { declinesTogether, type AnsweredChiefRequest, type ChiefRequest, type ChiefRequestList } from '@rerun/contracts'
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CrewRequestsApi } from '../../../shared/crew-requests/channels'
import { requestsText as t } from '../../../shared/crew-requests/strings'
import '../styles.css'
import './requests.css'

declare global {
    interface Window {
        crewRequests?: CrewRequestsApi
    }
}

// A tap or an Enter meant for what was under the window approves nothing.
const ARM_MS = 1_000

type Loaded = { state: 'loading' } | { state: 'error'; message: string | null } | { state: 'ready'; list: ChiefRequestList }
type Outcome = { title: string; answer: AnsweredChiefRequest | null }

function useDark(): void {
    const media = useMemo(() => matchMedia('(prefers-color-scheme: dark)'), [])
    useEffect(() => {
        const apply = () => void document.documentElement.classList.toggle('dark', media.matches)
        apply()
        media.addEventListener('change', apply)
        return () => media.removeEventListener('change', apply)
    }, [media])
}

function Requests({ api }: { api: CrewRequestsApi }) {
    const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
    const [shown, setShown] = useState<ChiefRequest | null>(null)
    const [outcome, setOutcome] = useState<Outcome | null>(null)
    // While an answer is on its way, or its outcome is read, the list may change but not what is on screen.
    const held = useRef(false)
    useDark()

    const read = useCallback(async () => {
        const answer = await api.list()
        if (!answer.ok) return setLoaded(previous => (previous.state === 'ready' ? previous : { state: 'error', message: answer.message }))
        setLoaded({ state: 'ready', list: answer.value })
        if (!held.current) setShown(current => answer.value.requests.find(request => request.id === current?.id) ?? answer.value.requests[0] ?? null)
    }, [api])

    useEffect(() => {
        void read()
        return api.onRefresh(() => void read())
    }, [api, read])

    if (outcome) {
        const more = loaded.state === 'ready' && loaded.list.requests.some(request => request.id !== shown?.id)
        const next = () => {
            held.current = false
            setOutcome(null)
            setShown(null)
            setLoaded({ state: 'loading' })
            void read()
        }
        return (
            <main className="asked asked-in" key="outcome">
                <h1>{outcome.title}</h1>
                <p className={outcome.answer?.state === 'done' ? 'asked-done' : 'asked-said'} role="status">
                    {outcome.answer?.text ?? t('noAnswer')}
                </p>
                <div className="asked-actions">
                    <button type="button" className="asked-primary" onClick={more ? next : () => api.close()}>
                        {t(more ? 'next' : 'done')}
                    </button>
                </div>
            </main>
        )
    }

    if (loaded.state !== 'ready') {
        return (
            <main className="asked">
                <h1>{t('title')}</h1>
                <p className="asked-muted asked-center" role="status">
                    {loaded.state === 'loading' ? t('loading') : (loaded.message ?? t('loadFailed'))}
                </p>
                {loaded.state === 'error' && (
                    <div className="asked-actions">
                        <button type="button" className="asked-secondary" onClick={() => void read()}>
                            {t('retry')}
                        </button>
                    </div>
                )}
            </main>
        )
    }

    const { requests, workspace } = loaded.list
    if (!shown) {
        return (
            <main className="asked">
                <h1>{t('title')}</h1>
                <p className="asked-muted asked-center">{t('empty')}</p>
                <div className="asked-actions">
                    <button type="button" className="asked-secondary" onClick={() => api.close()}>
                        {t('done')}
                    </button>
                </div>
            </main>
        )
    }

    const together = requests.filter(declinesTogether)
    const place = requests.findIndex(request => request.id === shown.id)
    const holding = async (how: () => Promise<Answer>): Promise<Answer> => {
        held.current = true
        const answer = await how()
        // Said no with a reason: the request may be answered again, or give way to the next.
        if (!answer.ok) held.current = false
        return answer
    }
    const declineAll = async (): Promise<Answer> => {
        held.current = true
        let failed: Answer | null = null
        for (const each of together) {
            const answer = await api.decline(each.id)
            if (!answer.ok) failed = answer
        }
        held.current = false
        if (!failed) api.close()
        return failed ?? { ok: true, value: { state: 'declined', text: '' } }
    }

    return (
        <Request
            key={shown.id}
            request={shown}
            place={requests.length > 1 && place >= 0 ? t('count', { n: place + 1, total: requests.length }) : null}
            intro={workspace ? t('intro', { workspace }) : t('introPlain')}
            onApprove={() => holding(() => api.approve(shown.id))}
            onDecline={() => holding(() => api.decline(shown.id))}
            onDeclineAll={together.length > 1 ? declineAll : null}
            onLater={() => api.later()}
            onAnswered={answer => {
                held.current = true
                setOutcome({ title: shown.title, answer })
            }}
        />
    )
}

type Answer = Awaited<ReturnType<CrewRequestsApi['approve']>>

type RequestProps = {
    request: ChiefRequest
    place: string | null
    intro: string
    onApprove: () => Promise<Answer>
    onDecline: () => Promise<Answer>
    onDeclineAll: (() => Promise<Answer>) | null
    onLater: () => void
    onAnswered: (answer: AnsweredChiefRequest | null) => void
}

function Request({ request, place, intro, onApprove, onDecline, onDeclineAll, onLater, onAnswered }: RequestProps) {
    const longRows = request.rows.filter(row => row.long).length
    const [armed, setArmed] = useState(false)
    const [readRows, setReadRows] = useState<ReadonlySet<number>>(new Set())
    const [busy, setBusy] = useState<'approve' | 'decline' | null>(null)
    const [failure, setFailure] = useState<string | null>(null)
    const read = readRows.size >= longRows

    useEffect(() => {
        const timer = setTimeout(() => setArmed(true), ARM_MS)
        return () => clearTimeout(timer)
    }, [])

    const answer = async (how: 'approve' | 'decline') => {
        if (busy) return
        setBusy(how)
        setFailure(null)
        const result = await (how === 'approve' ? onApprove() : onDecline())
        setBusy(null)
        if (result.ok) return onAnswered(result.value)
        // The service said why, and nothing happened. Silence after Approve says nothing about what did.
        if (result.message || how === 'decline') return setFailure(result.message ?? t('loadFailed'))
        onAnswered(null)
    }

    const declineAll = async () => {
        if (!onDeclineAll || busy) return
        setBusy('decline')
        setFailure(null)
        const result = await onDeclineAll()
        setBusy(null)
        if (!result.ok) setFailure(result.message ?? t('loadFailed'))
    }

    return (
        <main className="asked asked-in">
            <header>
                <p className="asked-muted">
                    {t('title')}
                    {place && <span className="asked-place">{place}</span>}
                </p>
                <h1>{request.title}</h1>
                <p className="asked-muted">{intro}</p>
            </header>
            <dl className="asked-rows">
                {request.rows.map((row, index) => (
                    <div key={row.label} className={row.long ? 'asked-row asked-row-long' : 'asked-row'}>
                        <dt>
                            {row.label}
                            {row.long && <span className="asked-place">{t('characters', { n: row.value.length.toLocaleString() })}</span>}
                        </dt>
                        <dd>{row.long ? <LongText text={row.value} label={row.label} onRead={() => setReadRows(rows => (rows.has(index) ? rows : new Set([...rows, index])))} /> : row.value}</dd>
                    </div>
                ))}
            </dl>
            <p className="asked-muted">
                {request.note} {t('unknownHint')}
            </p>
            {failure && (
                <p className="asked-error" role="alert">
                    {failure}
                </p>
            )}
            <footer>
                {!read && <p className="asked-muted asked-center">{t('readFirst')}</p>}
                <div className="asked-actions">
                    <button type="button" className="asked-secondary" disabled={!armed || !!busy} onClick={() => void answer('decline')}>
                        {t('decline')}
                    </button>
                    <button type="button" className="asked-primary" disabled={!armed || !read || !!busy} onClick={() => void answer('approve')}>
                        {t(busy === 'approve' ? 'approving' : 'approve')}
                    </button>
                </div>
                <div className="asked-more">
                    <button type="button" disabled={!!busy} onClick={onLater}>
                        {t('later')}
                    </button>
                    {onDeclineAll && (
                        <button type="button" disabled={!armed || !!busy} onClick={() => void declineAll()}>
                            {t('declineAll')}
                        </button>
                    )}
                </div>
            </footer>
        </main>
    )
}

function LongText({ text, label, onRead }: { text: string; label: string; onRead: () => void }) {
    const box = useRef<HTMLDivElement>(null)
    const check = useCallback(() => {
        const el = box.current
        if (el && el.clientHeight > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 4) onRead()
    }, [onRead])
    useEffect(() => {
        check()
        const sized = new ResizeObserver(check)
        if (box.current) sized.observe(box.current)
        return () => sized.disconnect()
    }, [check])
    return (
        <div ref={box} className="asked-long" onScroll={check} tabIndex={0} role="region" aria-label={label}>
            {text}
        </div>
    )
}

const root = document.getElementById('root')
if (root && window.crewRequests) {
    createRoot(root).render(
        <StrictMode>
            <Requests api={window.crewRequests} />
        </StrictMode>,
    )
}

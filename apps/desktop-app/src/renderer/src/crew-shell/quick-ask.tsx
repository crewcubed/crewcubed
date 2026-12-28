// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Quick Ask on an organization's server: one field, sent to the coworker named Chief in a new
// conversation, which the main window then opens.

import { Button } from '@rerun/ui/primitives'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { QuickAskChief, QuickAskSendResult } from '../../../shared/crew-shell/channels'
import { leadLabel } from '@rerun/contracts'
import { openLead } from '../../../shared/crew-words'
import { crewShellStrings, fill } from '../../../shared/crew-shell/strings'
import { mount } from '../mount'
import { crewShell } from './shell'

const words = crewShellStrings().quickAsk

type Notice = Exclude<QuickAskSendResult['status'], 'sent' | 'empty'> | null

function noticeText(notice: Notice, name: string): string | null {
    if (notice === 'no-chief') return words.noChief
    if (notice === 'no-workspace') return words.noWorkspace
    if (notice === 'signed-out') return words.signedOut
    if (notice === 'busy') return fill(words.busy, { name })
    if (notice === 'failed') return words.failed
    return null
}

function QuickAsk() {
    const shell = crewShell()
    const [chief, setChief] = useState<QuickAskChief | null>(null)
    const [text, setText] = useState('')
    const [sending, setSending] = useState(false)
    const [notice, setNotice] = useState<Notice>(null)
    const field = useRef<HTMLTextAreaElement>(null)

    const refresh = useCallback(() => {
        if (!shell) return
        void shell.quickAsk.chief().then((next) => {
            setChief(next)
            setNotice(next.status === 'ready' ? null : next.status)
        })
        field.current?.focus()
    }, [shell])

    useEffect(() => {
        refresh()
        window.addEventListener('focus', refresh)
        const stopShortcut = shell?.quickAsk.onShortcut(() => refresh())
        const stopHidden = shell?.quickAsk.onHidden(() => setNotice(null))
        return () => {
            window.removeEventListener('focus', refresh)
            stopShortcut?.()
            stopHidden?.()
        }
    }, [refresh, shell])

    const name = chief?.status === 'ready' ? chief.name : leadLabel(openLead())
    const ready = chief?.status === 'ready'

    const send = useCallback(async () => {
        if (!shell || sending || !text.trim()) return
        setSending(true)
        setNotice(null)
        shell.quickAsk.hold(true)
        const result = await shell.quickAsk.send(text)
        shell.quickAsk.hold(false)
        setSending(false)
        if (result.status === 'sent') return setText('')
        if (result.status !== 'empty') setNotice(result.status)
    }, [sending, shell, text])

    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === 'Escape') {
            event.preventDefault()
            shell?.quickAsk.close()
        } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            void send()
        }
    }

    const shown = noticeText(notice, name)

    return (
        <div className="flex h-full flex-col gap-2 rounded-2xl border border-border/60 bg-popover/85 p-4 text-popover-foreground shadow-xl backdrop-blur-xl">
            <textarea
                ref={field}
                autoFocus
                rows={2}
                value={text}
                maxLength={4000}
                disabled={sending || !ready}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder={fill(words.placeholder, { name })}
                aria-label={fill(words.placeholder, { name })}
                className="min-h-0 w-full flex-1 resize-none bg-transparent text-lg leading-snug outline-none placeholder:text-muted-foreground disabled:opacity-60"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span role="status" className={shown ? 'text-warning' : undefined}>
                    {sending ? fill(words.sending, { name }) : (shown ?? words.hint)}
                </span>
                {notice && notice !== 'busy' && notice !== 'failed' ? (
                    <Button size="sm" variant="secondary" onClick={() => shell?.quickAsk.openApp()}>
                        {words.openApp}
                    </Button>
                ) : null}
            </div>
        </div>
    )
}

mount(<QuickAsk />)

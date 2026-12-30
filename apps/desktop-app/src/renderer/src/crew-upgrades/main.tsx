// [CREW-CUBED] Upgrades. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Upgrades window: the same choices, prices, credit packs and notices as the phone's Settings → Upgrades.
import { isIncludedApp, NO_UPGRADES, sameUpgradeChoice, upgradeMonthlyCents, type UpgradeChoice, type UpgradesView } from '@rerun/contracts'
import { formatNumber, longDate } from '@rerun/i18n/format'
import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CrewUpgradesApi } from '../../../shared/crew-upgrades/channels'
import { upgradesText as t } from '../../../shared/crew-upgrades/strings'
import '../styles.css'
import './upgrades.css'

declare global {
    interface Window {
        crewUpgrades?: CrewUpgradesApi
    }
}

type Loaded = { state: 'loading' } | { state: 'error'; message: string | null } | { state: 'ready'; view: UpgradesView }

function useDark(): void {
    const media = useMemo(() => matchMedia('(prefers-color-scheme: dark)'), [])
    useEffect(() => {
        const apply = () => void document.documentElement.classList.toggle('dark', media.matches)
        apply()
        media.addEventListener('change', apply)
        return () => media.removeEventListener('change', apply)
    }, [media])
}

function noticeOf(view: UpgradesView, locale: string): { text: string; tone: 'destructive' | 'attention' } | null {
    if (!view.forSale) return { text: t('notOpen'), tone: 'attention' }
    if (!view.canChange) return { text: t('onlyAdmin'), tone: 'attention' }
    if (view.status === 'pastDue') return { text: t('statusPastDue'), tone: 'destructive' }
    if (view.status === 'settingUp') return { text: t('statusSettingUp'), tone: 'attention' }
    if (view.endsAtPeriodEnd && view.renewsAt) return { text: t('endsAtPeriodEnd', { date: longDate(view.renewsAt, locale) }), tone: 'attention' }
    if (view.scheduled) return { text: t('scheduled', { size: t(`${view.scheduled.machineSize}_name`), date: longDate(view.scheduled.at, locale) }), tone: 'attention' }
    return null
}

function Upgrades() {
    const api = window.crewUpgrades
    const [locale, setLocale] = useState('en')
    const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
    const [choice, setChoice] = useState<UpgradeChoice>(NO_UPGRADES)
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState<string | null>(null)
    useDark()

    const read = useCallback(async () => {
        if (!api) return
        const answer = await api.view()
        if (answer.ok) {
            setLoaded({ state: 'ready', view: answer.value })
            setChoice(answer.value.paid)
        } else setLoaded(previous => (previous.state === 'ready' ? previous : { state: 'error', message: answer.message }))
    }, [api])

    useEffect(() => {
        if (!api) return
        void api.locale().then(setLocale)
        void read()
        return api.onRefresh(() => void read())
    }, [api, read])

    if (loaded.state !== 'ready') {
        return (
            <main className="upgrades">
                <h1>{t('title')}</h1>
                {loaded.state === 'loading' && (
                    <p className="upgrades-muted upgrades-loading" role="status">
                        {t('loading')}
                    </p>
                )}
                {loaded.state === 'error' && (
                    <>
                        <p className="upgrades-muted">{loaded.message ?? t('loadFailed')}</p>
                        <div className="upgrades-actions">
                            <button type="button" className="upgrades-secondary" onClick={() => void read()}>
                                {t('retry')}
                            </button>
                        </div>
                    </>
                )}
            </main>
        )
    }

    const { view } = loaded
    const money = (cents: number) => formatNumber(cents / 100, locale, { style: 'currency', currency: view.offer.currency.toUpperCase() })
    const editable = view.canChange && view.forSale && !busy
    const total = upgradeMonthlyCents(view.offer, choice)
    const changed = !sameUpgradeChoice(choice, view.paid)
    const notice = noticeOf(view, locale)
    const count = (value: number) => formatNumber(value, locale)

    const submit = async () => {
        if (!api) return
        setBusy(true)
        setMessage(null)
        const answer = await api.change(choice)
        setBusy(false)
        if (!answer.ok) return setMessage(`${t('changeFailed')}. ${answer.message ?? ''}`.trim())
        setLoaded({ state: 'ready', view: answer.value })
        if (view.status === 'none') setMessage(t('checkout'))
        else {
            setChoice(answer.value.paid)
            setMessage(t('changed'))
        }
    }

    const buyCredits = async (priceId: string) => {
        if (!api) return
        setBusy(true)
        setMessage(null)
        const answer = await api.buyCredits(priceId)
        setBusy(false)
        setMessage(answer.ok ? t('checkout') : `${t('changeFailed')}. ${answer.message ?? ''}`.trim())
    }

    const billing = async () => {
        if (!api) return
        const answer = await api.billing()
        if (!answer.ok) setMessage(`${t('changeFailed')}. ${answer.message ?? ''}`.trim())
    }

    return (
        <main className="upgrades">
            <h1>{t('title')}</h1>
            <p className="upgrades-muted">{t('intro')}</p>
            {notice && (
                <p className="upgrades-notice" data-tone={notice.tone}>
                    {notice.text}
                </p>
            )}
            {view.credits.left !== null && (
                <div className="upgrades-card upgrades-balance" data-testid="credits-balance">
                    <span className="upgrades-balance-label">{t('balance')}</span>
                    <span className="upgrades-balance-count">{count(view.credits.left)}</span>
                    <span className="upgrades-muted">{view.credits.owed > 0 ? t('creditsOwed', { count: count(view.credits.owed) }) : t('balanceNote')}</span>
                </div>
            )}

            <section>
                <h2>{t('machine')}</h2>
                <div className="upgrades-card" role="radiogroup" aria-label={t('machine')}>
                    {view.offer.machines.map(machine => (
                        <button
                            key={machine.size}
                            type="button"
                            role="radio"
                            aria-checked={choice.machineSize === machine.size}
                            className="upgrades-row"
                            disabled={!editable || machine.unitCents === null}
                            onClick={() => setChoice(current => ({ ...current, machineSize: machine.size }))}
                        >
                            <span className="upgrades-check">{choice.machineSize === machine.size ? '✓' : ''}</span>
                            <span className="upgrades-row-main">
                                <span>
                                    {t(`${machine.size}_name`)} · {machine.unitCents === null ? t('notForSale') : machine.unitCents === 0 ? t('included') : t('perMonth', { price: money(machine.unitCents) })}
                                </span>
                                <span>
                                    {t(machine.size)}. {t('specs', { vcpus: machine.vcpus, memory: machine.memoryGib, disk: machine.diskGib })}
                                </span>
                            </span>
                        </button>
                    ))}
                </div>
                <p className="upgrades-muted">{t('runsOn', { size: t(`${view.running.machineSize}_name`) })}</p>
            </section>

            <section>
                <h2>{t('proApps')}</h2>
                <div className="upgrades-card">
                    {view.offer.proApps.filter(line => !isIncludedApp(line.app)).map(line => (
                        <div key={line.app} className="upgrades-row">
                            <span className="upgrades-row-main">
                                <span>{t(line.app)}</span>
                                <span>{t('notForSale')}</span>
                            </span>
                        </div>
                    ))}
                    {(['slack', 'telegram'] as const).map(app => (
                        <div key={app} className="upgrades-row">
                            <span className="upgrades-row-main">
                                <span>{t(app)}</span>
                                <span>{t('included')}</span>
                            </span>
                        </div>
                    ))}
                </div>
                <p className="upgrades-muted">{t('proAppsLater')}</p>
            </section>

            <section>
                <h2>{t('credits')}</h2>
                <div className="upgrades-card">
                    {view.credits.packs.length === 0 ? (
                        <div className="upgrades-row">
                            <span className="upgrades-row-main">
                                <span>{t('creditsNone')}</span>
                            </span>
                        </div>
                    ) : (
                        view.credits.packs.map(pack => (
                            <div key={pack.priceId} className="upgrades-row upgrades-row-center">
                                <span className="upgrades-row-main">
                                    <span>{t('creditPack', { count: count(pack.credits) })}</span>
                                    <span>{t('creditPrice', { price: money(pack.cents) })}</span>
                                </span>
                                {view.canChange && (
                                    <button type="button" className="upgrades-secondary upgrades-buy" disabled={busy} onClick={() => void buyCredits(pack.priceId)}>
                                        {t('buy')}
                                    </button>
                                )}
                            </div>
                        ))
                    )}
                </div>
                {view.credits.left === null && view.credits.owed > 0 && <p className="upgrades-muted">{t('creditsOwed', { count: count(view.credits.owed) })}</p>}
            </section>

            <div className="upgrades-card">
                <div className="upgrades-total">
                    <span>{t('total')}</span>
                    <span>{total === null ? t('notForSale') : t('perMonth', { price: money(total) })}</span>
                </div>
            </div>
            {view.renewsAt && !view.endsAtPeriodEnd && <p className="upgrades-muted">{t('renews', { date: longDate(view.renewsAt, locale) })}</p>}
            {message && <p className="upgrades-muted" role="status">{message}</p>}

            {view.canChange && (
                <div className="upgrades-actions">
                    {view.forSale && (
                        <button type="button" className="upgrades-primary" disabled={!changed || busy || total === null} onClick={() => void submit()}>
                            {view.status === 'none' ? t('pay') : t('save')}
                        </button>
                    )}
                    {view.status !== 'none' && (
                        <button type="button" className="upgrades-secondary" onClick={() => void billing()}>
                            {t('billing')}
                        </button>
                    )}
                </div>
            )}
        </main>
    )
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Upgrades />
    </StrictMode>,
)

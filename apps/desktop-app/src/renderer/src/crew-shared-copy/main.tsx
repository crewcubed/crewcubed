// [CREW-CUBED] Share links. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The shared Crew Member window: the same card as the phone's (its picture, what it comes with, its apps),
// then the Depts. of the workspace and Add (docs/crew-cubed/designs/own-add-a-copy.md).
import type { AddedShare, Dept, ShareCard } from '@rerun/contracts'
import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CrewSharedCopyApi } from '../../../shared/crew-shared-copy/channels'
import { sharedCopyText as t, type SharedCopyText } from '../../../shared/crew-shared-copy/strings'
import '../styles.css'
import './shared-copy.css'

declare global {
    interface Window {
        crewSharedCopy?: CrewSharedCopyApi
    }
}

type Loaded = { state: 'loading' } | { state: 'error'; message: string | null } | { state: 'ready'; card: ShareCard; depts: Dept[] | null }

const counted = (n: number, one: SharedCopyText, many: SharedCopyText) => t(n === 1 ? one : many, { n })

function useDark(): void {
    const media = useMemo(() => matchMedia('(prefers-color-scheme: dark)'), [])
    useEffect(() => {
        const apply = () => void document.documentElement.classList.toggle('dark', media.matches)
        apply()
        media.addEventListener('change', apply)
        return () => media.removeEventListener('change', apply)
    }, [media])
}

export function SharedCopy({ api }: { api: CrewSharedCopyApi }) {
    const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
    const [deptId, setDeptId] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)
    const [failure, setFailure] = useState<string | null>(null)
    const [added, setAdded] = useState<{ share: AddedShare; dept: string } | null>(null)
    useDark()

    const read = useCallback(async () => {
        const [card, depts] = await Promise.all([api.card(), api.depts()])
        if (!card.ok) return setLoaded({ state: 'error', message: card.message })
        const list = depts.ok ? depts.value : null
        setLoaded({ state: 'ready', card: card.value, depts: list })
        setDeptId(list?.[0]?.id ?? null)
        setAdded(null)
        setFailure(null)
    }, [api])

    useEffect(() => {
        void read()
        return api.onRefresh(() => {
            setLoaded({ state: 'loading' })
            void read()
        })
    }, [api, read])

    if (loaded.state !== 'ready') {
        return (
            <main className="shared">
                <h1>{t('title')}</h1>
                {loaded.state === 'loading' && (
                    <p className="shared-muted shared-center shared-in" role="status">
                        {t('loading')}
                    </p>
                )}
                {loaded.state === 'error' && (
                    <>
                        <p className="shared-muted shared-center">{loaded.message ?? t('loadFailed')}</p>
                        <div className="shared-actions">
                            <button type="button" className="shared-secondary" onClick={() => void read()}>
                                {t('retry')}
                            </button>
                        </div>
                    </>
                )}
            </main>
        )
    }

    const { card, depts } = loaded
    const dept = depts?.find(candidate => candidate.id === deptId) ?? null
    const counts = [card.skills.length > 0 && counted(card.skills.length, 'skillsOne', 'skillsMany'), card.schedules > 0 && counted(card.schedules, 'schedulesOne', 'schedulesMany')].filter(Boolean).join(', ')
    const extras = [card.carries.memories && t('memories'), card.carries.database && t('database'), card.carries.files && t('files')].filter((extra): extra is string => !!extra)
    const yours = [card.keys > 0 && counted(card.keys, 'keysOne', 'keysMany'), card.signIns > 0 && counted(card.signIns, 'signInsOne', 'signInsMany')].filter(Boolean).join(', ')

    const add = async () => {
        if (!dept || busy) return
        setBusy(true)
        setFailure(null)
        const answer = await api.add(dept.id)
        setBusy(false)
        if (answer.ok) setAdded({ share: answer.value, dept: dept.name })
        else setFailure(answer.message ?? t('addFailed', { name: card.name }))
    }

    return (
        <main className="shared shared-in">
            {card.picture && <img className="shared-face" src={card.picture} alt="" />}
            <div>
                <h1>{card.name}</h1>
                <p className="shared-muted shared-center">{card.description || t('fallbackDescription')}</p>
            </div>
            <section className="shared-card">
                <h2>{t('comesWith')}</h2>
                <p>{counts || t('instructionsOnly')}</p>
                {extras.map(extra => (
                    <p key={extra}>{extra}</p>
                ))}
            </section>
            {card.apps.length > 0 && (
                <section className="shared-card">
                    <h2>{t('apps')}</h2>
                    <ul className="shared-apps">
                        {card.apps.map(app => (
                            <li key={app.name}>
                                {app.icon && <img src={app.icon} alt="" />}
                                {app.name}
                            </li>
                        ))}
                    </ul>
                    <p className="shared-muted">{yours ? `${t('appsHint')} ${yours}.` : t('appsHint')}</p>
                </section>
            )}
            {added ? (
                <>
                    <p className="shared-done" role="status">
                        {t(added.share.switchedOn ? 'added' : 'addedOff', { name: added.share.name, dept: added.dept })}
                    </p>
                    <div className="shared-actions">
                        <button type="button" className="shared-primary" onClick={() => api.close()}>
                            {t('done')}
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <section>
                        <h2>{t('pickDept')}</h2>
                        {depts ? (
                            <div className="shared-depts" role="radiogroup" aria-label={t('pickDept')}>
                                {depts.map(candidate => (
                                    <button key={candidate.id} type="button" role="radio" aria-checked={candidate.id === deptId} className="shared-dept" onClick={() => setDeptId(candidate.id)}>
                                        <span>{candidate.name}</span>
                                        {candidate.id === deptId && <span className="shared-check">✓</span>}
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="shared-error">{t('noDepts')}</p>
                        )}
                    </section>
                    {failure && (
                        <p className="shared-error" role="alert">
                            {failure}
                        </p>
                    )}
                    <div className="shared-actions">
                        <button type="button" className="shared-primary" disabled={!dept || busy} onClick={() => void add()}>
                            {dept ? t('add', { dept: dept.name }) : t('pickDept')}
                        </button>
                    </div>
                    <p className="shared-muted shared-center">{t('addHint')}</p>
                </>
            )}
        </main>
    )
}

const root = document.getElementById('root')
if (root && window.crewSharedCopy) {
    createRoot(root).render(
        <StrictMode>
            <SharedCopy api={window.crewSharedCopy} />
        </StrictMode>,
    )
}

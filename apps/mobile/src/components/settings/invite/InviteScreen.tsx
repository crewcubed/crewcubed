// [CREW-CUBED] Invite Members. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Preferences → Invite Members (docs/crew-cubed/invite-depts.md): an address, and every Dept., some or none. The Crew
// Cubed service sends the invitation; the hub's own call for the phone always gives every Dept.
import type { InviteDepts } from '@rerun/contracts'
import { useCallback, useEffect, useState } from 'react'
import { Alert, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { SettingsSheet } from '@/components/settings/SettingsSheet'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { CheckRow, Section, Separator, SwitchRow } from '@/components/ui/GroupedList'
import { Skeleton } from '@/components/ui/Skeleton'
import { TextField } from '@/components/ui/TextField'
import { fetchInviteDepts, sendInvitation } from '@/data/crew-cubed-service'
import { spacing } from '@/theme/tokens'

export type InviteActions = { load: typeof fetchInviteDepts; send: typeof sendInvitation }
const ACTIONS: InviteActions = { load: fetchInviteDepts, send: sendInvitation }

const WHOLE_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function InviteScreen({ actions = ACTIONS }: { actions?: InviteActions }) {
    const t = useTranslations('mobileInvite.screen')
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const [view, setView] = useState<InviteDepts | 'loading' | 'error'>('loading')
    const [email, setEmail] = useState('')
    const [every, setEvery] = useState(true)
    const [picked, setPicked] = useState<string[]>([])
    const [sending, setSending] = useState(false)

    const load = useCallback(() => {
        if (!accessToken || workspaceId === undefined) return
        actions.load({ accessToken, workspaceId }).then(setView, () => setView('error'))
    }, [accessToken, workspaceId, actions])

    useEffect(load, [load])

    const retry = () => {
        setView('loading')
        load()
    }

    if (view === 'loading') {
        return (
            <SettingsSheet title={t('title')}>
                <Skeleton style={{ height: 156 }} />
            </SettingsSheet>
        )
    }
    if (view === 'error' || !view.admin) {
        return (
            <SettingsSheet title={t('title')}>
                <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
                    <AppText variant="callout" tone="muted">
                        {t(view === 'error' ? 'loadFailed' : 'onlyAdmin')}
                    </AppText>
                    {view === 'error' && <Button label={t('retry')} variant="outline" onPress={retry} />}
                </View>
            </SettingsSheet>
        )
    }

    const address = email.trim()
    const send = async () => {
        if (!accessToken || workspaceId === undefined) return
        setSending(true)
        try {
            const sent = await actions.send({ accessToken, workspaceId }, address, every ? null : picked)
            const names = view.depts.filter(dept => sent.deptIds?.includes(dept.id)).map(dept => dept.name)
            Alert.alert(t('sent'), sent.deptIds === null ? t('sentAll', { email: sent.email }) : names.length > 0 ? t('sentSome', { email: sent.email, depts: names.join(', ') }) : t('sentNone', { email: sent.email }))
            setEmail('')
            setEvery(true)
            setPicked([])
        } catch (err) {
            Alert.alert(t('failed'), err instanceof Error ? err.message : undefined)
        } finally {
            setSending(false)
        }
    }

    return (
        <SettingsSheet title={t('title')}>
            <View style={{ gap: spacing.lg, paddingHorizontal: spacing.lg }}>
                <AppText variant="callout" tone="muted">
                    {t('intro')}
                </AppText>
                <TextField id="invite-email" label={t('email')} placeholder={t('placeholder')} value={email} onChangeText={setEmail} verbatim disabled={sending} maxLength={200} />
            </View>

            <Section title={t('access')}>
                <CheckRow testID="invite-all" label={t('all')} detail={t('allDetail')} checked={every} disabled={sending} onPress={() => setEvery(true)} />
                <Separator />
                <CheckRow testID="invite-choose" label={t('choose')} detail={t('chooseDetail')} checked={!every} disabled={sending} onPress={() => setEvery(false)} />
            </Section>

            {!every && view.depts.length > 0 && (
                <Section title={t('pick')}>
                    {view.depts.map((dept, index) => (
                        <View key={dept.id}>
                            {index > 0 && <Separator />}
                            <SwitchRow testID={`invite-dept-${dept.id}`} label={dept.name} disabled={sending} value={picked.includes(dept.id)} onValueChange={on => setPicked(current => (on ? [...current, dept.id] : current.filter(id => id !== dept.id)))} />
                        </View>
                    ))}
                </Section>
            )}
            {!every && picked.length === 0 && (
                <AppText variant="footnote" tone="muted" style={{ paddingHorizontal: spacing.lg }}>
                    {view.depts.length === 0 ? `${t('noDepts')} ${t('none')}` : t('none')}
                </AppText>
            )}

            <View style={{ paddingHorizontal: spacing.lg }}>
                <Button label={t('send')} loading={sending} disabled={sending || !WHOLE_ADDRESS.test(address)} onPress={() => void send()} stretch />
            </View>
        </SettingsSheet>
    )
}

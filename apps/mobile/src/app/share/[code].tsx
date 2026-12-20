// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Crew Member someone shared on crewcubed.com/s/<code>: its picture, what it comes with and its apps, then
// Add to a Dept. The copy is made by the Crew Cubed service with the person's own session, so Crew Cubed
// adds it only where they may add Crew Members (docs/crew-cubed/designs/own-add-a-copy.md).
import type { Dept, ShareCard } from '@rerun/contracts'
import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Alert, ScrollView, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { DeptPicker } from '@/components/templates/DeptPicker'
import { AppText } from '@/components/ui/AppText'
import { GlassButton, GLASS_BUTTON_SIZE } from '@/components/ui/GlassButton'
import { PillButton } from '@/components/ui/PillButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { addShare, readShare, ServiceCallError } from '@/data/crew-cubed-service'
import { EASE_OUT, MOTION } from '@/theme/motion'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

const PICTURE_SIZE = 112
const APP_ICON_SIZE = 20

type Loaded = { state: 'loading' } | { state: 'failed'; message?: string } | { state: 'ready'; card: ShareCard }

export default function SharedCrewMember() {
    const t = useTranslations('mobileSharedCopy.screen')
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const { code } = useLocalSearchParams<{ code: string }>()
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const caller = accessToken && workspaceId !== undefined ? { accessToken, workspaceId } : null
    const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
    const [picking, setPicking] = useState(false)
    const [adding, setAdding] = useState(false)

    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        if (!accessToken || workspaceId === undefined || !code) return
        let current = true
        readShare({ accessToken, workspaceId }, code).then(
            card => current && setLoaded({ state: 'ready', card }),
            (err: unknown) => current && setLoaded({ state: 'failed', message: err instanceof ServiceCallError ? err.message : undefined }),
        )
        return () => {
            current = false
        }
    }, [accessToken, workspaceId, code, attempt])

    const retry = () => {
        setLoaded({ state: 'loading' })
        setAttempt(count => count + 1)
    }

    const addTo = (dept: Dept) => {
        if (!caller || loaded.state !== 'ready' || adding) return
        const name = loaded.card.name
        setPicking(false)
        setAdding(true)
        addShare(caller, code, dept.id)
            .then(
                added => {
                    Alert.alert(added.switchedOn ? t('added', { name: added.name, dept: dept.name }) : t('addedOff', { name: added.name, dept: dept.name }))
                    router.dismissAll()
                },
                (err: unknown) => Alert.alert(t('addFailed', { name }), err instanceof ServiceCallError ? err.message : undefined),
            )
            .finally(() => setAdding(false))
    }

    return (
        <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                <GlassButton symbol="x" label={t('close')} onPress={() => router.back()} />
                <AppText variant="headline" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
                    {t('title')}
                </AppText>
                <View style={{ width: GLASS_BUTTON_SIZE }} />
            </View>
            <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.xl, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
                {loaded.state === 'loading' && (
                    <View style={{ alignItems: 'center', gap: spacing.md }}>
                        <Skeleton style={{ width: PICTURE_SIZE, height: PICTURE_SIZE, borderRadius: radius.lg }} />
                        <Skeleton style={{ width: 160, height: 24, borderRadius: radius.sm }} />
                        <Skeleton style={{ height: 96, alignSelf: 'stretch', borderRadius: radius.lg }} />
                    </View>
                )}
                {loaded.state === 'failed' && (
                    <View style={{ alignItems: 'flex-start', gap: spacing.md }}>
                        <AppText variant="callout" tone="muted">
                            {loaded.message ?? t('loadFailed')}
                        </AppText>
                        <PillButton label={t('retry')} variant="secondary" onPress={retry} />
                    </View>
                )}
                {loaded.state === 'ready' && (
                    <Animated.View entering={FadeIn.duration(MOTION.base).easing(EASE_OUT)} style={{ gap: spacing.lg }}>
                        <SharedCard card={loaded.card} />
                        <View style={{ gap: spacing.sm }}>
                            <PillButton label={t('add')} loading={adding} disabled={!caller} onPress={() => setPicking(true)} />
                            <AppText variant="footnote" tone="muted" style={{ textAlign: 'center' }}>
                                {t('addHint')}
                            </AppText>
                        </View>
                    </Animated.View>
                )}
            </ScrollView>
            {caller && <DeptPicker visible={picking} caller={caller} onPick={addTo} onClose={() => setPicking(false)} />}
        </View>
    )
}

function SharedCard({ card }: { card: ShareCard }) {
    const t = useTranslations('mobileSharedCopy.screen')
    const theme = useTheme()
    const counts = [card.skills.length > 0 && t('skills', { n: card.skills.length }), card.schedules > 0 && t('schedules', { n: card.schedules })].filter(Boolean).join(', ')
    const extras = [card.carries.memories && t('memories'), card.carries.database && t('database'), card.carries.files && t('files')].filter(Boolean) as string[]
    const yours = [card.keys > 0 && t('keys', { n: card.keys }), card.signIns > 0 && t('signIns', { n: card.signIns })].filter(Boolean).join(', ')
    const section = { backgroundColor: theme.card, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm }

    return (
        <View style={{ gap: spacing.lg }}>
            <View style={{ alignItems: 'center', gap: spacing.sm }}>
                {card.picture && <Image source={{ uri: card.picture }} style={{ width: PICTURE_SIZE, height: PICTURE_SIZE, borderRadius: radius.lg, backgroundColor: theme.muted }} contentFit="cover" />}
                <AppText variant="title" style={{ textAlign: 'center' }}>
                    {card.name}
                </AppText>
                <AppText variant="callout" tone="muted" style={{ textAlign: 'center' }}>
                    {card.description || t('fallbackDescription')}
                </AppText>
            </View>
            <View style={section}>
                <AppText variant="footnote" tone="muted" medium>
                    {t('comesWith')}
                </AppText>
                <AppText variant="callout">{counts || t('instructionsOnly')}</AppText>
                {extras.map(extra => (
                    <AppText key={extra} variant="callout">
                        {extra}
                    </AppText>
                ))}
            </View>
            {card.apps.length > 0 && (
                <View style={section}>
                    <AppText variant="footnote" tone="muted" medium>
                        {t('apps')}
                    </AppText>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                        {card.apps.map(app => (
                            <View key={app.name} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: theme.muted, borderRadius: radius.pill, paddingVertical: 4, paddingLeft: app.icon ? 6 : 10, paddingRight: 10 }}>
                                {app.icon && <Image source={{ uri: app.icon }} style={{ width: APP_ICON_SIZE, height: APP_ICON_SIZE, borderRadius: 5 }} contentFit="contain" />}
                                <AppText variant="footnote">{app.name}</AppText>
                            </View>
                        ))}
                    </View>
                    <AppText variant="footnote" tone="muted">
                        {yours ? `${t('appsHint')} ${yours}.` : t('appsHint')}
                    </AppText>
                </View>
            )}
        </View>
    )
}

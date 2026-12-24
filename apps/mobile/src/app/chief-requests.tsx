// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What Chief asks an admin: one request at a time, with everything that would be written, then Approve or Decline
// (docs/crew-cubed/designs/chief-approvals.md). The request on screen never changes under the finger.
import { declinesTogether, type AnsweredChiefRequest, type ChiefRequest, type ChiefRequestList } from '@rerun/contracts'
import { router } from 'expo-router'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { AppText } from '@/components/ui/AppText'
import { GlassButton, GLASS_BUTTON_SIZE } from '@/components/ui/GlassButton'
import { Separator } from '@/components/ui/GroupedList'
import { PillButton } from '@/components/ui/PillButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { answerChiefRequest, fetchChiefRequests, ServiceCallError } from '@/data/crew-cubed-service'
import { putOffRequests } from '@/lib/crew-cubed-chief-requests'
import { EASE_OUT, MOTION } from '@/theme/motion'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

// A tap meant for what was under the sheet approves nothing.
export const ARM_MS = 1_000

type Loaded = { state: 'loading' } | { state: 'failed'; message?: string } | { state: 'ready'; list: ChiefRequestList }

export default function ChiefRequests() {
    const t = useTranslations('mobileChiefRequests.sheet')
    const theme = useTheme()
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
    const [outcome, setOutcome] = useState<{ title: string; answer: AnsweredChiefRequest | null } | null>(null)
    const waiting = useRef<string[]>([])

    const load = useCallback(() => {
        if (!accessToken || workspaceId === undefined) return
        setLoaded({ state: 'loading' })
        setOutcome(null)
        fetchChiefRequests({ accessToken, workspaceId }).then(
            list => {
                waiting.current = list.requests.map(request => request.id)
                setLoaded({ state: 'ready', list })
            },
            (err: unknown) => setLoaded({ state: 'failed', message: err instanceof ServiceCallError ? err.message : undefined }),
        )
    }, [accessToken, workspaceId])

    useEffect(load, [load])
    // However the sheet goes, what it left unanswered does not open it again at once.
    const open = useRef(true)
    useEffect(() => {
        open.current = true
        return () => {
            open.current = false
            putOffRequests(waiting.current)
        }
    }, [])

    const requests = loaded.state === 'ready' ? loaded.list.requests : []
    const request = requests[0]
    const together = requests.filter(declinesTogether)
    const answered = (id: string) => {
        waiting.current = waiting.current.filter(other => other !== id)
    }

    const answer = async (how: 'approve' | 'decline', asked: ChiefRequest): Promise<string | null> => {
        if (!accessToken || workspaceId === undefined) return t('loadFailed')
        try {
            const said = await answerChiefRequest({ accessToken, workspaceId }, asked.id, how)
            answered(asked.id)
            setOutcome({ title: asked.title, answer: said })
            return null
        } catch (err) {
            // The service said why, and nothing happened. Silence after Approve says nothing about what did.
            if (err instanceof ServiceCallError) return err.message
            if (how === 'decline') return t('loadFailed')
            answered(asked.id)
            setOutcome({ title: asked.title, answer: null })
            return null
        }
    }

    const declineAll = async (): Promise<string | null> => {
        if (!accessToken || workspaceId === undefined) return t('loadFailed')
        const answers = await Promise.allSettled(together.filter(each => waiting.current.includes(each.id)).map(each => answerChiefRequest({ accessToken, workspaceId }, each.id, 'decline').then(() => answered(each.id))))
        const failed = answers.find(each => each.status === 'rejected')
        if (failed) return failed.reason instanceof ServiceCallError ? failed.reason.message : t('loadFailed')
        // Closed meanwhile: going back would close the screen under the sheet.
        if (open.current) router.back()
        return null
    }

    return (
        <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                <GlassButton symbol="x" label={t('later')} onPress={() => router.back()} />
                <AppText variant="headline" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
                    {t('title')}
                </AppText>
                <View style={{ width: GLASS_BUTTON_SIZE }} />
            </View>
            {outcome ? (
                <Told title={outcome.title} text={outcome.answer?.text ?? t('noAnswer')} good={outcome.answer?.state === 'done'} label={requests.length > 1 ? t('next') : t('done')} onPress={requests.length > 1 ? load : () => router.back()} />
            ) : loaded.state === 'loading' ? (
                <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
                    <Skeleton style={{ width: 220, height: 28, borderRadius: radius.sm }} />
                    <Skeleton style={{ height: 180, alignSelf: 'stretch', borderRadius: radius.lg }} />
                </View>
            ) : loaded.state === 'failed' ? (
                <Told text={loaded.message ?? t('loadFailed')} label={t('retry')} onPress={load} />
            ) : request ? (
                <Asked
                    key={request.id}
                    request={request}
                    workspace={loaded.list.workspace}
                    total={requests.length}
                    onAnswer={how => answer(how, request)}
                    onDeclineAll={together.length > 1 ? declineAll : null}
                />
            ) : (
                <Told text={t('empty')} label={t('done')} onPress={() => router.back()} />
            )}
        </View>
    )
}

function Told({ title, text, good, label, onPress }: { title?: string; text: string; good?: boolean; label: string; onPress: () => void }) {
    return (
        <Animated.View entering={FadeIn.duration(MOTION.base).easing(EASE_OUT)} style={{ gap: spacing.lg, paddingHorizontal: spacing.lg, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
            {title && <AppText variant="title">{title}</AppText>}
            <AppText variant="callout" tone={good ? undefined : 'muted'} accessibilityRole="alert">
                {text}
            </AppText>
            <PillButton label={label} onPress={onPress} />
        </Animated.View>
    )
}

type AskedProps = { request: ChiefRequest; workspace: string; total: number; onAnswer: (how: 'approve' | 'decline') => Promise<string | null>; onDeclineAll: (() => Promise<string | null>) | null }

function Asked({ request, workspace, total, onAnswer, onDeclineAll }: AskedProps) {
    const t = useTranslations('mobileChiefRequests.sheet')
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const [armed, setArmed] = useState(false)
    const [read, setRead] = useState(false)
    const [busy, setBusy] = useState<'approve' | 'decline' | null>(null)
    const [failure, setFailure] = useState<string | null>(null)
    const sizes = useRef({ view: 0, content: 0, offset: 0 })

    useEffect(() => {
        const timer = setTimeout(() => setArmed(true), ARM_MS)
        return () => clearTimeout(timer)
    }, [])

    const measured = (next: Partial<typeof sizes.current>) => {
        sizes.current = { ...sizes.current, ...next }
        const { view, content, offset } = sizes.current
        if (view > 0 && content > 0 && offset + view >= content - 8) setRead(true)
    }

    const answer = async (how: 'approve' | 'decline') => {
        setBusy(how)
        setFailure(null)
        const failed = await onAnswer(how)
        if (failed === null) return
        setBusy(null)
        setFailure(failed)
    }

    const declineAll = async () => {
        if (!onDeclineAll) return
        setBusy('decline')
        setFailure(null)
        const failed = await onDeclineAll()
        if (failed === null) return
        setBusy(null)
        setFailure(failed)
    }

    return (
        <Animated.View entering={FadeIn.duration(MOTION.base).easing(EASE_OUT)} style={{ flex: 1 }}>
            <ScrollView
                testID="chief-request"
                style={{ flex: 1 }}
                scrollEventThrottle={64}
                onLayout={event => measured({ view: event.nativeEvent.layout.height })}
                onContentSizeChange={(_, height) => measured({ content: height })}
                onScroll={event => measured({ offset: event.nativeEvent.contentOffset.y, view: event.nativeEvent.layoutMeasurement.height, content: event.nativeEvent.contentSize.height })}
                contentContainerStyle={{ gap: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, maxWidth: 520, width: '100%', alignSelf: 'center' }}
            >
                <View style={{ gap: spacing.xs }}>
                    {total > 1 && (
                        <AppText variant="footnote" tone="muted">
                            {t('place', { n: 1, total })}
                        </AppText>
                    )}
                    <AppText variant="title">{request.title}</AppText>
                    <AppText variant="callout" tone="muted">
                        {t('intro', { workspace })}
                    </AppText>
                    <AppText variant="callout" tone="muted">
                        {`${request.note} ${t('hint')}`}
                    </AppText>
                </View>
                <View style={{ backgroundColor: theme.card, borderRadius: radius.lg, paddingVertical: spacing.xs }}>
                    {request.rows.map((row, index) => (
                        <Fragment key={row.label}>
                            {index > 0 && <Separator inset={spacing.md} />}
                            <View style={{ gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                                <AppText variant="footnote" tone="muted">
                                    {row.label}
                                </AppText>
                                <AppText variant="callout" selectable>
                                    {row.value}
                                </AppText>
                            </View>
                        </Fragment>
                    ))}
                </View>
            </ScrollView>
            <View style={{ gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
                {failure !== null && (
                    <AppText variant="footnote" tone="destructive" accessibilityRole="alert" style={{ textAlign: 'center' }}>
                        {failure}
                    </AppText>
                )}
                {!read && failure === null && (
                    <AppText variant="footnote" tone="muted" style={{ textAlign: 'center' }}>
                        {t('readFirst')}
                    </AppText>
                )}
                <PillButton label={t('approve')} loading={busy === 'approve'} disabled={!armed || !read || busy !== null} onPress={() => void answer('approve')} />
                <PillButton label={t('decline')} variant="secondary" loading={busy === 'decline'} disabled={!armed || busy !== null} onPress={() => void answer('decline')} />
                {onDeclineAll && <PillButton label={t('declineAll')} variant="secondary" disabled={!armed || busy !== null} onPress={() => void declineAll()} />}
            </View>
        </Animated.View>
    )
}

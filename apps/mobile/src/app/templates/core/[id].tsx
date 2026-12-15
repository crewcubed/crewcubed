// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One Core Crew template, from the Crew Cubed service: its badge, its Crew Members and Add to a Dept.,
// which installs it through the service into the Dept. picked (docs/crew-cubed/our-chief.md, phase 1a).
// Only an admin of the workspace adds it; the service refuses anyone else.
import type { Dept } from '@rerun/contracts'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { usePaneInsets } from '@/components/layout/PaneSize'
import { coreCrewAsTemplate } from '@/components/templates/core-crew-template'
import { CrewCubedTemplateCard, templateTitle } from '@/components/templates/CrewCubedTemplateCard'
import { CrewMemberRow } from '@/components/templates/CrewCubedTemplateRows'
import { DeptPicker } from '@/components/templates/DeptPicker'
import { AppText } from '@/components/ui/AppText'
import { GlassButton, GLASS_BUTTON_SIZE } from '@/components/ui/GlassButton'
import { PillButton } from '@/components/ui/PillButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { installCoreTemplate, useCoreCrewCatalog } from '@/data/crew-cubed-service'
import { crewMembersOf } from '@/data/crew-cubed-templates'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

export default function CoreCrewDetail() {
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const pane = usePaneInsets()
    const topBar = usePaneInsets({ clearWindowControls: true })
    const { id } = useLocalSearchParams<{ id: string }>()
    const t = useTranslations('mobileTemplates.core')
    const tLibrary = useTranslations('mobileTemplates.library')
    const tDetail = useTranslations('mobileTemplates.detail')
    const { session, me } = useAuth()
    const catalog = useCoreCrewCatalog()
    const [picking, setPicking] = useState(false)
    const [adding, setAdding] = useState(false)

    const item = catalog.state === 'ready' ? catalog.items.find(candidate => candidate.id === id) : undefined
    const template = item ? coreCrewAsTemplate(item) : undefined
    const admin = me?.workspace.role === 'admin'
    const caller = session?.access_token && me ? { accessToken: session.access_token, workspaceId: me.workspace.id } : null

    // No Dept.: it joins the workspace's first one (Jason, 2026-12-15: "they should also just be allowed to be added").
    const addTo = (dept: Dept | null) => {
        if (!caller || !template || adding) return
        setPicking(false)
        setAdding(true)
        const name = templateTitle(template)
        installCoreTemplate(caller, template.id, dept?.id)
            .then(
                () => {
                    Alert.alert(dept ? t('added', { name, dept: dept.name }) : t('addedToCrew', { name }))
                    router.dismissAll()
                },
                (err: unknown) => Alert.alert(t('addFailed', { name }), err instanceof Error ? err.message : undefined)
            )
            .finally(() => setAdding(false))
    }

    return (
        <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top + spacing.sm, paddingLeft: pane.left, paddingRight: pane.right }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md, marginLeft: topBar.left - pane.left, marginRight: topBar.right - pane.right }}>
                <GlassButton symbol="chevron-left" label={tLibrary('title')} onPress={() => router.back()} />
                <AppText variant="headline" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
                    {template ? templateTitle(template) : tLibrary('coreCrew')}
                </AppText>
                <View style={{ width: GLASS_BUTTON_SIZE }} />
            </View>
            <ScrollView contentContainerStyle={{ gap: spacing.xl, paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}>
                {catalog.state === 'loading' && <Skeleton style={{ height: 180, borderRadius: radius.lg }} />}
                {(catalog.state === 'error' || catalog.state === 'off') && (
                    <View style={{ alignItems: 'flex-start', gap: spacing.md }}>
                        <AppText variant="callout" tone="muted">
                            {tLibrary('loadFailed')}
                        </AppText>
                        <PillButton label={tLibrary('retry')} variant="secondary" onPress={catalog.reload} />
                    </View>
                )}
                {catalog.state === 'ready' && !template && (
                    <AppText variant="callout" tone="muted">
                        {t('notFound')}
                    </AppText>
                )}
                {template && (
                    <>
                        <CrewCubedTemplateCard template={template} />
                        <View style={{ gap: spacing.sm }}>
                            {admin && <PillButton label={t('add')} loading={adding} disabled={!caller} onPress={() => addTo(null)} />}
                            {admin && <PillButton label={t('addToDept')} variant="secondary" disabled={!caller || adding} onPress={() => setPicking(true)} />}
                            <AppText variant="footnote" tone="muted" style={{ textAlign: 'center' }}>
                                {admin ? t('addHint') : t('askAdmin')}
                            </AppText>
                        </View>
                        {!!template.tagline && (
                            <View style={{ gap: spacing.sm }}>
                                <AppText variant="headline">{tDetail('about')}</AppText>
                                <AppText variant="callout">{template.tagline}</AppText>
                            </View>
                        )}
                        {template.agents.length > 0 && (
                            <View style={{ gap: spacing.sm }}>
                                <AppText variant="headline">{tDetail('crewMembers')}</AppText>
                                {crewMembersOf([template]).map(member => (
                                    <CrewMemberRow key={member.key} member={member} />
                                ))}
                            </View>
                        )}
                    </>
                )}
            </ScrollView>
            {caller && <DeptPicker visible={picking} caller={caller} onPick={addTo} onClose={() => setPicking(false)} />}
        </View>
    )
}

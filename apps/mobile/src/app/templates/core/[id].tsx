// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One Core Crew template, from the Crew Cubed service: its badge, its Crew Members and Add to My Crew /
// Add to a Dept. (AddToCrew), which install it through the service (docs/crew-cubed/our-chief.md, phase 1a).
import { router, useLocalSearchParams } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { usePaneInsets } from '@/components/layout/PaneSize'
import { AddToCrew } from '@/components/templates/AddToCrew'
import { coreCrewAsTemplate } from '@/components/templates/core-crew-template'
import { CrewCubedTemplateCard, templateTitle } from '@/components/templates/CrewCubedTemplateCard'
import { CrewMemberRow } from '@/components/templates/CrewCubedTemplateRows'
import { AppText } from '@/components/ui/AppText'
import { GlassButton, GLASS_BUTTON_SIZE } from '@/components/ui/GlassButton'
import { PillButton } from '@/components/ui/PillButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { useCoreCrewCatalog } from '@/data/crew-cubed-service'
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
    const catalog = useCoreCrewCatalog()

    const item = catalog.state === 'ready' ? catalog.items.find(candidate => candidate.id === id) : undefined
    const template = item ? coreCrewAsTemplate(item) : undefined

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
                        <AddToCrew templateId={template.id} name={templateTitle(template)} />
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
        </View>
    )
}

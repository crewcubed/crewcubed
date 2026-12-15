// [CREW-CUBED] One template of the library: its badge, what it is, its Crew Members, their use cases and
// tools, and Use Template, which asks the Chief of Staff to install it (the web's Install button runs
// the same install; the phone has no route of its own to it).
import { router, useLocalSearchParams } from 'expo-router'
import { Alert, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { setPendingAsk } from '@/chat/pending-ask'
import { LAST_CONVERSATION } from '@/components/chat/conversation-pages'
import { usePaneInsets } from '@/components/layout/PaneSize'
import { CrewCubedTemplateCard } from '@/components/templates/CrewCubedTemplateCard'
import { CrewMemberRow, ToolRow, UseCaseRow } from '@/components/templates/CrewCubedTemplateRows'
import { useCrewCubedTemplates } from '@/components/templates/useCrewCubedTemplates'
import { AppText } from '@/components/ui/AppText'
import { GlassButton, GLASS_BUTTON_SIZE } from '@/components/ui/GlassButton'
import { PillButton } from '@/components/ui/PillButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { webHost } from '@/config/environment'
import { crewMembersOf, useCasesOf, type PhoneTemplate } from '@/data/crew-cubed-templates'
import { useChiefOfStaff } from '@/data/useForemanName'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <View style={{ gap: spacing.sm }}>
            <AppText variant="headline">{title}</AppText>
            {children}
        </View>
    )
}

function TemplateBody({ template }: { template: PhoneTemplate }) {
    const theme = useTheme()
    const t = useTranslations('mobileTemplates.detail')
    const chiefOfStaff = useChiefOfStaff()
    const useCases = useCasesOf(template).flat()
    const members = crewMembersOf([template])
    const about = template.longDescription || template.tagline

    const useTemplate = () => {
        if (!chiefOfStaff) {
            Alert.alert(template.title, t('noChief', { host: webHost }))
            return
        }
        setPendingAsk(t('installRequest', { title: template.title, slug: template.slug }))
        router.push({ pathname: '/chat/[id]', params: { id: LAST_CONVERSATION } })
    }

    return (
        <>
            <CrewCubedTemplateCard template={template} />

            <View style={{ gap: spacing.sm }}>
                <PillButton label={t('useTemplate')} onPress={useTemplate} />
                <AppText variant="footnote" tone="muted" style={{ textAlign: 'center' }}>
                    {t('useHint')}
                </AppText>
            </View>

            {!!about && (
                <Section title={t('about')}>
                    <AppText variant="callout">{about}</AppText>
                    {template.setupMinutes > 0 && (
                        <AppText variant="footnote" tone="muted">
                            {t('setup', { minutes: template.setupMinutes })}
                        </AppText>
                    )}
                </Section>
            )}

            {members.length > 0 && (
                <Section title={t('crewMembers')}>
                    {members.map(member => (
                        <View key={member.key} style={{ gap: spacing.xs }}>
                            <CrewMemberRow member={member} />
                            {!!member.agent.description && (
                                <AppText variant="footnote" tone="muted" style={{ paddingHorizontal: spacing.md }}>
                                    {member.agent.description}
                                </AppText>
                            )}
                        </View>
                    ))}
                </Section>
            )}

            {useCases.length > 0 && (
                <Section title={t('useCases')}>
                    {useCases.map(useCase => (
                        <UseCaseRow key={useCase.id} useCase={useCase} />
                    ))}
                </Section>
            )}

            {template.connectors.length > 0 && (
                <Section title={t('tools')}>
                    <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: theme.card, padding: spacing.md, gap: spacing.md }}>
                        {template.connectors.map(connector => (
                            <View key={connector.slug} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                                <ToolRow tools={[connector]} size={28} />
                                <AppText variant="callout">{connector.name}</AppText>
                            </View>
                        ))}
                    </View>
                </Section>
            )}
        </>
    )
}

export default function TemplateDetail() {
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const pane = usePaneInsets()
    const topBar = usePaneInsets({ clearWindowControls: true })
    const { slug } = useLocalSearchParams<{ slug: string }>()
    const t = useTranslations('mobileTemplates.detail')
    const tLibrary = useTranslations('mobileTemplates.library')
    const library = useCrewCubedTemplates()
    const template = library.state === 'ready' ? library.templates.find(candidate => candidate.slug === slug) : undefined

    return (
        <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top + spacing.sm, paddingLeft: pane.left, paddingRight: pane.right }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md, marginLeft: topBar.left - pane.left, marginRight: topBar.right - pane.right }}>
                <GlassButton symbol="chevron-left" label={tLibrary('title')} onPress={() => router.back()} />
                <AppText variant="headline" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
                    {template?.title ?? tLibrary('title')}
                </AppText>
                <View style={{ width: GLASS_BUTTON_SIZE }} />
            </View>
            <ScrollView contentContainerStyle={{ gap: spacing.xl, paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}>
                {library.state === 'loading' && <Skeleton style={{ height: 180, borderRadius: radius.lg }} />}
                {library.state === 'error' && (
                    <View style={{ alignItems: 'flex-start', gap: spacing.md }}>
                        <AppText variant="callout" tone="muted">
                            {tLibrary('loadFailed')}
                        </AppText>
                        <PillButton label={tLibrary('retry')} variant="secondary" onPress={library.reload} />
                    </View>
                )}
                {library.state === 'ready' && !template && (
                    <AppText variant="callout" tone="muted">
                        {t('notFound')}
                    </AppText>
                )}
                {template && <TemplateBody template={template} />}
            </ScrollView>
        </View>
    )
}

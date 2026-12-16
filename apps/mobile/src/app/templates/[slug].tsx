// [CREW-CUBED] One template of the library: its badge, what it is, its Crew Members, their use cases and
// tools, and Use Template, which types the install request into the Chief of Staff's General for the
// person to send (the web's Install button runs the same install; the phone has no route of its own to it).
// A workspace without a Chief of Staff (an organization's) has no one to install it here: no Use Template,
// and the screen says to use it in the Crew Cubed desktop app (customers never go to the web app, Jason
// 2026-12-15, docs/crew-cubed/crew-hq.md answer 17).
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { usePaneInsets } from '@/components/layout/PaneSize'
import { CrewCubedTemplateCard, templateTitle } from '@/components/templates/CrewCubedTemplateCard'
import { CrewMemberRow, ToolRow, UseCaseRow } from '@/components/templates/CrewCubedTemplateRows'
import { AddToCrew } from '@/components/templates/AddToCrew' // [CREW-CUBED]
import { useTemplateLibrary } from '@/components/templates/template-access'
import { chiefGeneralHref, draftInChiefGeneral } from '@/components/templates/template-install-draft'
import { useCrewCubedTemplates } from '@/components/templates/useCrewCubedTemplates'
import { AppText } from '@/components/ui/AppText'
import { GlassButton, GLASS_BUTTON_SIZE } from '@/components/ui/GlassButton'
import { PillButton } from '@/components/ui/PillButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { crewMembersOf, useCasesOf, type PhoneTemplate } from '@/data/crew-cubed-templates'
import { useCoreCrewCatalog } from '@/data/crew-cubed-service' // [CREW-CUBED] offered templates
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

function TemplateBody({ template, installs }: { template: PhoneTemplate; installs: boolean }) {
    const theme = useTheme()
    const t = useTranslations('mobileTemplates.detail')
    const { session, me } = useAuth()
    const [opening, setOpening] = useState(false)
    const useCases = useCasesOf(template).flat()
    const members = crewMembersOf([template])
    const about = template.longDescription || template.tagline
    // [CREW-CUBED] A template the service offers is added by the phone itself, from its Core Crew page.
    const catalog = useCoreCrewCatalog()
    const offered = catalog.state === 'ready' && catalog.items.some(item => item.id === template.id)
    const copyId = catalog.state === 'ready' ? catalog.library[template.slug] : undefined
    const tCore = useTranslations('mobileTemplates.core')

    const startInstall = async () => {
        if (!installs || !session?.access_token || !me || opening) return
        setOpening(true)
        try {
            await draftInChiefGeneral({ accessToken: session.access_token, workspaceId: me.workspace.id }, t('installRequest', { title: template.title, slug: template.slug }))
            router.push(chiefGeneralHref)
        } catch {
            Alert.alert(template.title, t('chiefUnreachable'))
        } finally {
            setOpening(false)
        }
    }

    return (
        <>
            <CrewCubedTemplateCard template={template} />

            {catalog.state === 'loading' ? null : copyId ? (
                <AddToCrew templateId={copyId} name={template.title} /> /* [CREW-CUBED] our copy (own-library.md) */
            ) : (
                <View style={{ gap: spacing.sm }}>
                    {offered && <PillButton label={tCore('add')} onPress={() => router.push({ pathname: '/templates/core/[id]', params: { id: template.id } })} /> /* [CREW-CUBED] */}
                    {!offered && installs && <PillButton label={t('useTemplate')} onPress={() => void startInstall()} loading={opening} />}
                    <AppText variant="footnote" tone="muted" style={{ textAlign: 'center' }}>
                        {offered ? tCore('addHint') : installs ? t('useHint') : t('useOnDesktopHint')}
                    </AppText>
                </View>
            )}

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
    const access = useTemplateLibrary()
    const template = library.state === 'ready' ? library.templates.find(candidate => candidate.slug === slug) : undefined

    if (!access.screens) return <Redirect href="/" />

    return (
        <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top + spacing.sm, paddingLeft: pane.left, paddingRight: pane.right }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md, marginLeft: topBar.left - pane.left, marginRight: topBar.right - pane.right }}>
                <GlassButton symbol="chevron-left" label={tLibrary('title')} onPress={() => router.back()} />
                <AppText variant="headline" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
                    {template ? templateTitle(template) : tLibrary('title')}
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
                {template && <TemplateBody template={template} installs={access.installs} />}
            </ScrollView>
        </View>
    )
}

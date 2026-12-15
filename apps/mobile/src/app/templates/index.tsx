// [CREW-CUBED] The template library on the phone: Templates, Crew Members and Use Cases, as the web's
// library lists them (docs/crew-cubed/phone-template-library.md).
import type { TemplateCategory } from '@rerun/contracts'
import { Redirect, router } from 'expo-router'
import { useMemo, useState, type ReactElement } from 'react'
import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { usePaneInsets } from '@/components/layout/PaneSize'
import { coreCrewAsTemplate } from '@/components/templates/core-crew-template'
import { CrewCubedTemplateCard } from '@/components/templates/CrewCubedTemplateCard'
import { CrewMemberRow, UseCaseRow } from '@/components/templates/CrewCubedTemplateRows'
import { useTemplateLibrary } from '@/components/templates/template-access'
import { useCrewCubedTemplates } from '@/components/templates/useCrewCubedTemplates'
import { AppText } from '@/components/ui/AppText'
import { GlassButton } from '@/components/ui/GlassButton'
import { PillButton } from '@/components/ui/PillButton'
import { SearchField } from '@/components/ui/SearchField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Skeleton } from '@/components/ui/Skeleton'
import { useCoreCrewCatalog } from '@/data/crew-cubed-service'
import { categoriesIn, crewMembersOf, findUseCases, matchesCrewMember, matchesTemplate } from '@/data/crew-cubed-templates'
import { useTheme } from '@/theme/theme'
import { brand, radius, spacing } from '@/theme/tokens'

type Tab = 'core' | 'templates' | 'crew' | 'useCases'

function CategoryChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
    const theme = useTheme()
    return (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} style={{ paddingHorizontal: spacing.md, height: 34, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: selected ? brand.base : theme.muted }}>
            <AppText variant="footnote" medium style={{ color: selected ? '#fff' : theme.foreground }}>
                {label}
            </AppText>
        </Pressable>
    )
}

const openTemplate = (slug: string) => router.push({ pathname: '/templates/[slug]', params: { slug } })
const openCoreCrew = (id: string) => router.push({ pathname: '/templates/core/[id]', params: { id } })

export default function TemplateLibrary() {
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const pane = usePaneInsets()
    const topBar = usePaneInsets({ clearWindowControls: true })
    const t = useTranslations('mobileTemplates.library')
    const tCategory = useTranslations('mobileTemplates.categories')
    const library = useCrewCubedTemplates()
    const { screens: available } = useTemplateLibrary()
    const catalog = useCoreCrewCatalog()
    const coreCrew = useMemo(() => (catalog.state === 'ready' ? catalog.items.map(coreCrewAsTemplate) : []), [catalog])
    const [chosenTab, setTab] = useState<Tab | null>(null)
    // Core Crew comes first, and the library opens on it while it loads (Jason, 2026-12-15).
    const hasCore = catalog.state !== 'off' && (catalog.state !== 'ready' || coreCrew.length > 0)
    const tab: Tab = chosenTab ?? (hasCore ? 'core' : 'templates')
    // A template the service offers is added from its Core Crew page, by the phone itself.
    const added = useMemo(() => new Set(coreCrew.map(template => template.id)), [coreCrew])
    const openAny = (template: { id: string; slug: string }) => (added.has(template.id) ? openCoreCrew(template.id) : openTemplate(template.slug))
    const [query, setQuery] = useState('')
    const [category, setCategory] = useState<TemplateCategory | null>(null)

    const templates = useMemo(() => (library.state === 'ready' ? library.templates : []), [library])
    const categories = useMemo(() => categoriesIn(templates), [templates])

    const rows = useMemo((): { key: string; render: () => ReactElement }[] => {
        if (tab === 'core')
            return coreCrew.filter(template => matchesTemplate(template, query)).map(template => ({ key: template.slug, render: () => <CrewCubedTemplateCard template={template} onPress={() => openCoreCrew(template.id)} /> }))
        if (tab === 'templates')
            return templates
                .filter(template => (!category || template.category === category) && matchesTemplate(template, query))
                .map(template => ({ key: template.slug, render: () => <CrewCubedTemplateCard template={template} onPress={() => openAny(template)} /> }))
        if (tab === 'crew')
            return crewMembersOf(templates)
                .filter(member => matchesCrewMember(member, query))
                .map(member => ({ key: member.key, render: () => <CrewMemberRow member={member} onPress={() => openAny(member.template)} /> }))
        return findUseCases(templates, query).map(useCase => ({ key: useCase.id, render: () => <UseCaseRow useCase={useCase} onPress={() => openAny(useCase.template)} /> }))
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `openAny` reads only `added`
    }, [tab, coreCrew, templates, category, query, added])

    const empty = { core: t('noTemplates'), templates: t('noTemplates'), crew: t('noCrewMembers'), useCases: t('noUseCases') }[tab]

    const source = tab === 'core' ? { state: catalog.state === 'off' ? 'error' : catalog.state, reload: catalog.reload } : { state: library.state, reload: library.reload }

    if (!available) return <Redirect href="/" />

    return (
        <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top + spacing.sm, paddingLeft: pane.left, paddingRight: pane.right }}>
            <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, marginLeft: topBar.left - pane.left, marginRight: topBar.right - pane.right }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <GlassButton symbol="chevron-left" label={t('title')} onPress={() => router.back()} />
                    <SearchField value={query} onChangeText={setQuery} placeholder={t('search')} />
                </View>
                <SegmentedControl<Tab>
                    options={[
                        ...(hasCore ? [{ value: 'core' as const, label: t('coreCrew') }] : []),
                        { value: 'templates', label: t('templates') },
                        { value: 'crew', label: t('crewMembers') },
                        { value: 'useCases', label: t('useCases') },
                    ]}
                    value={tab}
                    onChange={setTab}
                />
            </View>

            {source.state === 'loading' && (
                <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
                    {[0, 1, 2].map(index => (
                        <Skeleton key={index} style={{ height: 150, borderRadius: radius.lg }} />
                    ))}
                </View>
            )}

            {source.state === 'error' && (
                <View style={{ alignItems: 'flex-start', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
                    <AppText variant="callout" tone="muted">
                        {t('loadFailed')}
                    </AppText>
                    <PillButton label={t('retry')} variant="secondary" onPress={source.reload} />
                </View>
            )}

            {source.state === 'ready' && (
                <FlatList
                    data={rows}
                    keyExtractor={row => row.key}
                    renderItem={({ item }) => item.render()}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    refreshControl={<RefreshControl refreshing={tab !== 'core' && library.refreshing} onRefresh={source.reload} />}
                    contentContainerStyle={{ gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}
                    ListHeaderComponent={
                        tab === 'templates' && categories.length > 1 ? (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
                                <CategoryChip label={t('all')} selected={category === null} onPress={() => setCategory(null)} />
                                {categories.map(value => (
                                    <CategoryChip key={value} label={tCategory(value)} selected={category === value} onPress={() => setCategory(value)} />
                                ))}
                            </ScrollView>
                        ) : undefined
                    }
                    ListEmptyComponent={
                        <AppText variant="callout" tone="muted" style={{ paddingTop: spacing.lg }}>
                            {empty}
                        </AppText>
                    }
                />
            )}
        </View>
    )
}

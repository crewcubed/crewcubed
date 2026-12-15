// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Every Crew Member of Crew HQ as text, as the desktop's CampusList.tsx (answer 8): search, the New
// Dept. button, "Needs you" with the count of requests waiting on the customer, then one section per
// Crew HQ group. A Dept.'s heading carries its actions; a row opens the chat.

import { hqFilterList } from '@rerun/contracts'
import { useMemo, useState } from 'react'
import { Pressable, SectionList, StyleSheet, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { AppText } from '@/components/ui/AppText'
import { PillButton } from '@/components/ui/PillButton'
import { SearchField } from '@/components/ui/SearchField'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

import type { HqListAgent, HqPhoneList } from './list'

type Props = { list: HqPhoneList; pending: number; bottomInset: number; onOpen(id: string): void; onDept(deptId: string): void; onNewDept(): void }

type Section = { key: string; label: string; deptId: string | null; urgent: boolean; data: HqListAgent[] }

export function HqList({ list, pending, bottomInset, onOpen, onDept, onNewDept }: Props) {
    const theme = useTheme()
    const t = useTranslations('mobileHq.hq')
    const [query, setQuery] = useState('')
    const q = query.trim()
    const sections = useMemo(() => {
        const { shown, urgent } = hqFilterList(list.sections, list.agents.values(), q)
        const needs: Section[] = urgent.length > 0 || (pending > 0 && !q) ? [{ key: 'needs-you', label: t('needsYou'), deptId: null, urgent: true, data: urgent }] : []
        return [...needs, ...shown.map((section): Section => ({ key: section.key, label: section.label, deptId: section.deptId, urgent: false, data: section.agents }))]
    }, [list, pending, q, t])

    return (
        <View testID="hq-list" style={[styles.fill, { backgroundColor: theme.background }]}>
            <View style={styles.top}>
                <SearchField value={query} onChangeText={setQuery} placeholder={t('search')} />
                <PillButton label={t('newDept')} variant="secondary" onPress={onNewDept} />
            </View>
            <SectionList
                sections={sections}
                keyExtractor={(agent, index) => `${agent.id}:${index}`}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                stickySectionHeadersEnabled={false}
                contentContainerStyle={{ paddingBottom: bottomInset + spacing.lg }}
                renderSectionHeader={({ section }) => (
                    <View>
                        <View style={styles.heading}>
                            <AppText variant="footnote" medium accessibilityRole="header" style={[styles.headingText, section.urgent && { color: theme.attention }]}>
                                {section.label}
                            </AppText>
                            {section.deptId && (
                                <Pressable accessibilityRole="button" accessibilityLabel={t('deptActions', { name: section.label })} hitSlop={12} onPress={() => section.deptId && onDept(section.deptId)} style={styles.more}>
                                    <AppText tone="muted">⋯</AppText>
                                </Pressable>
                            )}
                        </View>
                        {section.urgent && pending > 0 && !q && (
                            <AppText variant="footnote" tone="muted" style={styles.pending}>
                                {t('pending', { n: pending })}
                            </AppText>
                        )}
                    </View>
                )}
                renderItem={({ item }) => (
                    <Pressable testID={`hq-row-${item.id}`} accessibilityRole="button" accessibilityLabel={t('characterLabel', { name: item.name, dept: item.boxLabel, status: t(`status.${item.status}`) })} onPress={() => onOpen(item.id)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.muted }]}>
                        <AppText style={styles.name} numberOfLines={1}>
                            {item.name}
                        </AppText>
                        <AppText variant="footnote" style={{ color: item.status === 'waiting' ? theme.attention : item.status === 'error' ? theme.destructive : theme.mutedForeground }}>
                            {t(`status.${item.status}`)}
                        </AppText>
                    </Pressable>
                )}
                ListEmptyComponent={q ? <AppText tone="muted" style={styles.empty}>{t('noMatch', { q })}</AppText> : undefined}
            />
        </View>
    )
}

const styles = StyleSheet.create({
    fill: { flex: 1 },
    top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
    heading: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xs },
    headingText: { flex: 1, textTransform: 'uppercase', letterSpacing: 0.4 },
    more: { minWidth: 44, minHeight: 32, alignItems: 'flex-end', justifyContent: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.md },
    name: { flex: 1 },
    pending: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
    empty: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
})

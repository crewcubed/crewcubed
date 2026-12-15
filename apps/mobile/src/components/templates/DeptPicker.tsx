// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Where a Core Crew template goes: one of the workspace's Depts., or a new one made here.
import type { Dept } from '@rerun/contracts'
import { useCallback, useEffect, useState } from 'react'
import { Alert, Modal, ScrollView, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { AppText } from '@/components/ui/AppText'
import { Card, Separator, SettingsRow } from '@/components/ui/GroupedList'
import { PillButton } from '@/components/ui/PillButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { promptText } from '@/components/ui/system-dialogs'
import { createDept, listDepts, type ServiceCaller } from '@/data/crew-cubed-service'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

type Props = { visible: boolean; caller: ServiceCaller; onPick: (dept: Dept) => void; onClose: () => void }

export function DeptPicker({ visible, caller, onPick, onClose }: Props) {
    const theme = useTheme()
    const t = useTranslations('mobileTemplates.core')
    const [depts, setDepts] = useState<Dept[] | 'loading' | 'error'>('loading')
    const [creating, setCreating] = useState(false)
    const { accessToken, workspaceId } = caller

    const load = useCallback(() => {
        setDepts('loading')
        listDepts({ accessToken, workspaceId }).then(setDepts, () => setDepts('error'))
    }, [accessToken, workspaceId])

    useEffect(() => {
        if (visible) load()
    }, [visible, load])

    const makeDept = () =>
        promptText({
            title: t('newDeptPrompt'),
            cancelLabel: t('cancel'),
            submitLabel: t('create'),
            preferred: true,
            onSubmit: name => {
                if (!name.trim() || creating) return
                setCreating(true)
                createDept({ accessToken, workspaceId }, name.trim())
                    .then(onPick, (err: unknown) => Alert.alert(t('createFailed'), err instanceof Error ? err.message : undefined))
                    .finally(() => setCreating(false))
            },
        })

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={{ flex: 1, backgroundColor: theme.background }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg }}>
                    <AppText variant="headline">{t('pickDept')}</AppText>
                    <PillButton label={t('cancel')} variant="secondary" onPress={onClose} />
                </View>
                <ScrollView contentContainerStyle={{ gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl }}>
                    {depts === 'loading' && <Skeleton style={{ height: 120, borderRadius: radius.lg }} />}
                    {depts === 'error' && (
                        <View style={{ alignItems: 'flex-start', gap: spacing.md }}>
                            <AppText variant="callout" tone="muted">
                                {t('loadDeptsFailed')}
                            </AppText>
                            <PillButton label={t('retry')} variant="secondary" onPress={load} />
                        </View>
                    )}
                    {Array.isArray(depts) && depts.length === 0 && (
                        <AppText variant="callout" tone="muted">
                            {t('noDepts')}
                        </AppText>
                    )}
                    {Array.isArray(depts) && depts.length > 0 && (
                        <Card>
                            {depts.map((dept, index) => (
                                <View key={dept.id}>
                                    {index > 0 && <Separator />}
                                    <SettingsRow label={dept.name} accessory="chevron" disabled={creating} onPress={() => onPick(dept)} />
                                </View>
                            ))}
                        </Card>
                    )}
                    {Array.isArray(depts) && (
                        <Card>
                            <SettingsRow label={t('newDept')} icon="plus" loading={creating} disabled={creating} onPress={makeDept} />
                        </Card>
                    )}
                </ScrollView>
            </View>
        </Modal>
    )
}

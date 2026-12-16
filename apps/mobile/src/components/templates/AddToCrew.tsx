// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Add to My Crew and Add to a Dept. for a template the Crew Cubed service offers: a Core Crew template, or
// our copy of a Rerun library template (docs/crew-cubed/own-library.md). Installs through the service; only
// an admin of the workspace sees the buttons, and the service refuses anyone else.
import type { Dept } from '@rerun/contracts'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { DeptPicker } from '@/components/templates/DeptPicker'
import { AppText } from '@/components/ui/AppText'
import { PillButton } from '@/components/ui/PillButton'
import { installCoreTemplate } from '@/data/crew-cubed-service'
import { spacing } from '@/theme/tokens'

export function AddToCrew({ templateId, name }: { templateId: string; name: string }) {
    const t = useTranslations('mobileTemplates.core')
    const { session, me } = useAuth()
    const [picking, setPicking] = useState(false)
    const [adding, setAdding] = useState(false)
    const admin = me?.workspace.role === 'admin'
    const caller = session?.access_token && me ? { accessToken: session.access_token, workspaceId: me.workspace.id } : null

    // No Dept.: it joins the workspace's first one (Jason, 2026-12-15: "they should also just be allowed to be added").
    const addTo = (dept: Dept | null) => {
        if (!caller || adding) return
        setPicking(false)
        setAdding(true)
        installCoreTemplate(caller, templateId, dept?.id)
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
        <View style={{ gap: spacing.sm }}>
            {admin && <PillButton label={t('add')} loading={adding} disabled={!caller} onPress={() => addTo(null)} />}
            {admin && <PillButton label={t('addToDept')} variant="secondary" disabled={!caller || adding} onPress={() => setPicking(true)} />}
            <AppText variant="footnote" tone="muted" style={{ textAlign: 'center' }}>
                {admin ? t('addHint') : t('askAdmin')}
            </AppText>
            {caller && <DeptPicker visible={picking} caller={caller} onPick={addTo} onClose={() => setPicking(false)} />}
        </View>
    )
}

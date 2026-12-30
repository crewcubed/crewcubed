// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The workspace's name and picture, for an admin (docs/crew-cubed/workspace-settings-phone.md; Jason, 2026-12-30).
import { WORKSPACE_PICTURE_MAX } from '@rerun/contracts'
import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Alert, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { WorkspaceLogo } from '@/components/home/WorkspaceLogo'
import { useWorkspaceList } from '@/components/home/WorkspaceMenu'
import { SettingsSheet } from '@/components/settings/SettingsSheet'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { changeWorkspacePicture, renameWorkspace, type ServiceCaller } from '@/data/crew-cubed-service'
import { spacing } from '@/theme/tokens'

const NAME_MAX = 60
const PICTURE_SIZE = 96

export function WorkspaceScreen() {
    const t = useTranslations('mobileWorkspaceName')
    const { me, session, refreshMe } = useAuth()
    const { reload } = useWorkspaceList()
    const workspace = me?.workspace
    const [typed, setTyped] = useState<string | null>(null)
    const [saving, setSaving] = useState<'name' | 'picture' | null>(null)
    if (!session || !workspace) return null

    const name = (typed ?? workspace.name ?? '').trim()

    const save = async (what: 'name' | 'picture', call: (caller: ServiceCaller) => Promise<unknown>) => {
        setSaving(what)
        try {
            await call({ accessToken: session.access_token, workspaceId: workspace.id })
        } catch (error) {
            Alert.alert(t('failed'), error instanceof Error ? error.message : undefined)
            return setSaving(null)
        }
        // Saved: what the phone still shows catches up now, or the next time it is read.
        reload()
        await refreshMe().catch(() => {})
        setSaving(null)
    }

    const pick = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true })
        const image = result.canceled ? null : result.assets[0]?.base64
        if (!image) return
        if (image.length > WORKSPACE_PICTURE_MAX) return Alert.alert(t('failed'), t('tooBig'))
        await save('picture', caller => changeWorkspacePicture(caller, image))
    }

    return (
        <SettingsSheet title={t('title')}>
            <View style={{ alignItems: 'center', gap: spacing.md }}>
                <WorkspaceLogo workspace={workspace} size={PICTURE_SIZE} />
                <Button label={t('picture')} variant="outline" loading={saving === 'picture'} disabled={saving !== null} onPress={() => void pick()} />
            </View>
            <View style={{ gap: spacing.lg, paddingHorizontal: spacing.lg }}>
                <TextField id="workspace-name" label={t('name')} value={typed ?? workspace.name ?? ''} onChangeText={setTyped} disabled={saving !== null} maxLength={NAME_MAX} />
                <AppText variant="footnote" tone="muted">
                    {t('body')}
                </AppText>
                <Button label={t('save')} loading={saving === 'name'} disabled={saving !== null || !name || name === workspace.name} onPress={() => void save('name', caller => renameWorkspace(caller, name))} stretch />
            </View>
        </SettingsSheet>
    )
}

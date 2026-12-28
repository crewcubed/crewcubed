// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Rename Workspace, under the workspaces (Jason, 2026-12-28: "allow mobile users to change the name of their workspace").
// Only for an admin, as in the workspace's settings on the desktop. The service renames the open workspace.
import { Alert } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { MenuItem } from '@/components/ui/NativeMenu'
import { promptText } from '@/components/ui/system-dialogs'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'
import { renameWorkspace } from '@/data/crew-cubed-service'

const NAME_MAX = 60

export function RenameWorkspaceItem({ onRenamed }: { onRenamed?: () => void }) {
    const { me, session, refreshMe } = useAuth()
    const t = useTranslations('mobileWorkspaceName')
    const workspace = me?.workspace
    if (!SERVICE_ORIGIN || !session || !workspace || workspace.role !== 'admin') return null

    const save = async (typed: string) => {
        const name = typed.trim()
        if (!name || name === workspace.name) return
        if (name.length > NAME_MAX) return Alert.alert(t('failed'), t('tooLong', { max: String(NAME_MAX) }))
        try {
            await renameWorkspace({ accessToken: session.access_token, workspaceId: workspace.id }, name)
        } catch (err) {
            return Alert.alert(t('failed'), err instanceof Error ? err.message : undefined)
        }
        // Renamed: what the phone still shows catches up now, or the next time it is read.
        onRenamed?.()
        await refreshMe().catch(() => {})
    }
    const ask = () => promptText({ title: t('title'), message: t('body'), defaultValue: workspace.name ?? '', cancelLabel: t('cancel'), submitLabel: t('save'), preferred: true, onSubmit: name => void save(name) })
    return <MenuItem label={t('menu')} icon="pencil" onPress={ask} />
}

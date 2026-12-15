// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import type { InstalledServiceView } from '@rerun/contracts'
import { Alert } from 'react-native'
import { useTranslations } from 'use-intl'

import { disconnectService, removeService } from '@/api/crew-cubed-services'
import { useAuth } from '@/auth/AuthProvider'
import { showAppMenu } from '@/components/coworker/crew-cubed-app-menu'

const keyOf = (app: InstalledServiceView) => app.key ?? app.slug

// The Apps page's "…": undefined while the person cannot change this Crew Member's apps.
export function useAppMenu(agentId: string, reload: () => void, locked: boolean): ((app: InstalledServiceView) => void) | undefined {
    const { session, me } = useAuth()
    const t = useTranslations('mobileHq.apps')
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    if (locked || !accessToken || !workspaceId) return undefined
    const caller = { accessToken, workspaceId }

    return app => {
        const name = app.name
        const run = (change: () => Promise<void>) =>
            change().then(reload, (err: unknown) => Alert.alert(t('failed', { name }), err instanceof Error ? err.message : undefined))
        showAppMenu({
            connected: app.status === 'active' || app.status === 'error',
            texts: { disconnect: t('disconnect'), remove: t('remove'), cancel: t('cancel'), disconnectTitle: t('disconnectTitle', { name }), disconnectBody: t('disconnectBody', { name }), removeTitle: t('removeTitle', { name }), removeBody: t('removeBody', { name }) },
            onDisconnect: () => void run(() => disconnectService(caller, agentId, keyOf(app))),
            onRemove: () => void run(() => removeService(caller, agentId, keyOf(app))),
        })
    }
}

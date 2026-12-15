// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// New Dept., Rename and Delete through the Crew Cubed service, for a workspace with no Chief of Staff.
// Null where this app has no service to ask. A refusal shows the service's own words; a change reloads
// the board.
import { Alert } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'
import { createDept, deleteDept, renameDept } from '@/data/crew-cubed-service'

import type { DeptService } from './deptActions'

export function useDeptService(reload: () => void): DeptService | null {
    const { session, me } = useAuth()
    const t = useTranslations('mobileHq.hq')
    const accessToken = session?.access_token
    if (!SERVICE_ORIGIN || !accessToken || !me) return null
    const caller = { accessToken, workspaceId: me.workspace.id }
    const run = (change: Promise<unknown>) => void change.then(reload, (err: unknown) => Alert.alert(t('changeFailed'), err instanceof Error ? err.message : undefined))
    return {
        admin: me.workspace.role === 'admin',
        create: name => run(createDept(caller, name)),
        rename: (deptId, name) => run(renameDept(caller, deptId, name)),
        remove: deptId => run(deleteDept(caller, deptId)),
    }
}

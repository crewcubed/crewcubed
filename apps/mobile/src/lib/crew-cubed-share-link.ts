// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Crew Member's Share hands over the same link as the desktop app's: a copy of the Crew Member for
// someone signed in to Crew Cubed. Rerun's picture cards name Rerun and draw a cube in place of the Crew
// Member's picture, so the phone shares the link alone (docs/crew-cubed/share-a-crew-member.md).
import { useCallback, useState } from 'react'
import { Alert, Platform, Share } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { crewMemberCopyLink, ServiceCallError } from '@/data/crew-cubed-service'

export function useShareCopyLink(): { share: (crewMemberId: string) => void; busy: boolean } {
    const t = useTranslations('mobileCoworker.shareLink')
    const { session, me } = useAuth()
    const [busy, setBusy] = useState(false)
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id

    const share = useCallback(
        (crewMemberId: string) => {
            if (busy || !accessToken || workspaceId === undefined) return
            setBusy(true)
            crewMemberCopyLink({ accessToken, workspaceId }, crewMemberId)
                .then(url => Share.share(Platform.OS === 'ios' ? { url } : { message: url }))
                .catch((err: unknown) => Alert.alert(t('failed'), err instanceof ServiceCallError ? err.message : undefined))
                .finally(() => setBusy(false))
        },
        [busy, accessToken, workspaceId, t],
    )
    return { share, busy }
}

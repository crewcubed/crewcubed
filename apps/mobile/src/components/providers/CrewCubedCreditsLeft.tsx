// [CREW-CUBED] Upgrades, Jason 2026-12-18: the workspace's AI credits left, under Crew Cubed in AI Providers.
// The row shows only while the workspace runs on the included AI credits; the number comes from the
// Crew Cubed service, as on Upgrades (docs/crew-cubed/upgrades.md).
import { useEffect, useState } from 'react'

import { useAuth } from '@/auth/AuthProvider'
import { fetchUpgrades, type ServiceCaller } from '@/data/crew-cubed-service'

type LoadCredits = (caller: ServiceCaller) => Promise<{ credits: { left: number | null } }>

export function useCrewCubedCreditsLeft(load: LoadCredits = fetchUpgrades): number | null {
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const [left, setLeft] = useState<number | null>(null)

    useEffect(() => {
        if (!accessToken || !workspaceId) return
        let live = true
        load({ accessToken, workspaceId })
            .then(view => live && setLeft(view.credits.left))
            .catch(() => live && setLeft(null))
        return () => {
            live = false
        }
    }, [accessToken, workspaceId, load])

    return left
}

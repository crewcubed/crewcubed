// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { Redirect } from 'expo-router'

import { CollabScreen } from '@/collab/CollabScreen'
import { useCollabState } from '@/collab/door'
import { InTab } from '@/components/layout/InTab'
import { useIsSplit } from '@/components/layout/PaneSize'
import { COLLAB_ORIGIN } from '@/config/crew-cubed-collab'

// A wide window has no tab bar to leave by, and its rail has no Collab yet.
export default function CollabTabRoute() {
    const { allowed } = useCollabState()
    const split = useIsSplit()
    if (!COLLAB_ORIGIN || !allowed || split) return <Redirect href="/" />
    return (
        <InTab>
            <CollabScreen origin={COLLAB_ORIGIN} />
        </InTab>
    )
}

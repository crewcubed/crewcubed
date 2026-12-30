// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The address of Crew Collab. Unset in every build profile: the app then has no Collab at all. It goes with our
// own hub only, so a person signed in to a server of their own never has their token sent there.
import { collabOrigin } from '@rerun/contracts'

import { environment, type Environment } from '@/config/environment'

const OUR_HUB = 'https://app.crewcubed.com'

export function collabFor({ name, apiUrl }: Pick<Environment, 'name' | 'apiUrl'>, configured: string | undefined): string | null {
    return name === 'local' || (name !== 'custom' && apiUrl === OUR_HUB) ? collabOrigin(configured) : null
}

export const COLLAB_ORIGIN = collabFor(environment, process.env.EXPO_PUBLIC_CREW_CUBED_COLLAB_URL)

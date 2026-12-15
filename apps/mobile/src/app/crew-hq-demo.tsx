// [CREW-CUBED] Crew HQ. Crew HQ from fixture data in a development build (docs/crew-cubed/crew-hq.md,
// "Phone stage"); a release build sends it to the home.
import { Redirect } from 'expo-router'

export default function CrewHqDemo() {
    if (!__DEV__) return <Redirect href="/" />
    // Required here so a release build leaves the fixture out.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { HqDemo } = require('@/components/hq/HqDemo') as typeof import('@/components/hq/HqDemo')
    return <HqDemo />
}

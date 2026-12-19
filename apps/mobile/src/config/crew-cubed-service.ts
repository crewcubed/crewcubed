// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Where the Crew Cubed service runs (docs/crew-cubed/our-chief.md), picked by update channel as
// environment.ts picks the hub. A server the person picked in the app has no Crew Cubed service.
import * as Updates from 'expo-updates'

import { onCustomServer } from '@/config/environment'

export function serviceOriginFor(channel: string | null, custom: boolean): string | null {
    if (custom) return null
    // The Android APK is a preview build on the live hub: it asks the live service too. No staging service
    // has ever been deployed; service-staging.crewcubed.com does not resolve (2026-12-19).
    if (channel === 'production' || channel === 'preview') return 'https://service.crewcubed.com'
    if (channel === 'staging') return 'https://service-staging.crewcubed.com'
    return process.env.EXPO_PUBLIC_CREW_CUBED_SERVICE_URL ?? null
}

export const SERVICE_ORIGIN = serviceOriginFor(Updates.channel, onCustomServer)

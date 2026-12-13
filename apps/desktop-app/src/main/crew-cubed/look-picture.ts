// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Rerun's dock state keeps a look's eyes, mouth, colour and material only. On Crew Cubed a coworker
// wears its picture instead, so the picture the web app published is kept too, when it is one the
// hub could have given.

import { coworkerImageSchema, type CoworkerImageRef } from '@rerun/contracts'

export function lookPictureOf(raw: unknown): { image?: CoworkerImageRef } {
    if (!raw || typeof raw !== 'object') return {}
    const parsed = coworkerImageSchema.safeParse((raw as Record<string, unknown>).image)
    return parsed.success ? { image: parsed.data } : {}
}

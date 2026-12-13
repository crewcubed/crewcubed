// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Resizes a coworker's picture for the local pages (Crew Campus, the dock, the island). Kept apart
// from pictures.ts, which stays free of Electron.

import { nativeImage } from 'electron'
import { keptAsIs, type Resizer } from '../crew-blocks/pictures'

export const resizePicture: Resizer = (dataUrl, px) => {
    const image = nativeImage.createFromDataURL(dataUrl)
    if (image.isEmpty()) return keptAsIs(dataUrl)
    return image.resize({ width: px, height: px, quality: 'best' }).toDataURL()
}

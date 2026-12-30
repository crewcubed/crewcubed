// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The workspace's picture, changed from the phone (docs/crew-cubed/workspace-settings-phone.md).
import { changeWorkspacePictureSchema } from '@rerun/contracts'
import sharp from 'sharp'

import { ServiceError } from './errors.js'
import { parse } from './handlers.js'
import { requireAdmin, type Caller } from './identity.js'
import type { HubSession } from './sign-in.js'
import { saveWorkspaceForm } from './workspace-form.js'

const SIDE = 512
const PIXELS_MAX = 50_000_000

export async function changeWorkspacePicture(caller: Caller, hub: HubSession, body: unknown): Promise<undefined> {
    requireAdmin(caller)
    const { image } = parse(changeWorkspacePictureSchema, body)
    const picture = await sharp(Buffer.from(image, 'base64'), { limitInputPixels: PIXELS_MAX })
        .rotate()
        .resize(SIDE, SIDE, { fit: 'cover' })
        .png()
        .toBuffer()
        .catch(() => {
            throw new ServiceError('badInput', 'This picture could not be read. Try another one.')
        })
    await saveWorkspaceForm(hub, caller.workspaceId, form => form.append('logoFile', new Blob([new Uint8Array(picture)], { type: 'image/png' }), 'workspace.png'))
}

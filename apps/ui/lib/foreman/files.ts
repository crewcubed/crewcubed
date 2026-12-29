import 'server-only'

import type { WorkspaceContext } from '@/app/api/_auth/ownership'
import { invalidName } from '@/lib/files/path-guards'

export const FOREMAN_FILES_BUCKET = 'foreman-files'

// Every client names a foreman conversation with a UUID.
const FOREMAN_SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/

// Ownership is structural: the key names the workspace, the member and the conversation, so a
// request can be checked against the caller alone, without reading foreman_conversations.
//
// The key goes to the service-role storage client, and each of its calls reshapes it before the
// URL parser of `fetch` resolves it (upload merges `//`, download does not). Rather than predict the
// result, a segment that any of them could rewrite is refused, so the key stays the literal path.
export function foremanFileKey(ctx: Pick<WorkspaceContext, 'userId' | 'workspace'>, sessionId: string, path: string): string {
    if (!FOREMAN_SESSION_ID.test(sessionId)) throw new Error('Invalid foreman session id')
    if (path.split('/').some(invalidName)) throw new Error('Invalid foreman file path')
    return `${ctx.workspace.id}/${ctx.userId}/${sessionId}/${path}`
}

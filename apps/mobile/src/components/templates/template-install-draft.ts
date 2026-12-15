// [CREW-CUBED] Use Template types the install request into the Chief of Staff's General and leaves the
// send to the person. It is written where the composer keeps its draft, under the key the General's pane
// reads (`useConversationDraft`): the General's own id, or `general` before it is born. A draft waits
// there when the Chief cannot be reached yet (onboarding, an engine down), rather than being sent nowhere.
import { FOREMAN_AGENT_ID, THREAD_PAGE_SIZE } from '@rerun/contracts'

import type { Caller } from '@/api/client'
import { fetchForemanConversations } from '@/api/foreman'
import { GENERAL_PAGE_ID } from '@/components/chat/conversation-pages'
import { cachedDraft } from '@/data/local-cache'

export async function draftInChiefGeneral(caller: Caller, request: string): Promise<void> {
    const conversations = await fetchForemanConversations(caller, { limit: THREAD_PAGE_SIZE })
    const generalId = conversations.find(conversation => conversation.kind === 'general')?.id ?? GENERAL_PAGE_ID
    const draft = cachedDraft(caller.workspaceId, `${FOREMAN_AGENT_ID}-${generalId}`)
    const kept = draft.read()?.trim()
    if (kept?.includes(request)) return
    draft.save(kept ? `${kept}\n\n${request}` : request)
}

export const chiefGeneralHref = { pathname: '/chat/[id]' as const, params: { id: GENERAL_PAGE_ID } }

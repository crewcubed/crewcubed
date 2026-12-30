// [CREW-CUBED] The email that invites someone into a workspace, in our look: the platform's own one says it runs a business,
// even for a home, and cannot be changed. The wording is Jason's: any change needs his yes.
import { z } from 'zod'

import { emailButton, emailLink, emailPage, escapeHtml } from './email-look.js'
import type { OrgCall } from './hub.js'
import type { KvCommand } from './kv.js'
import type { Mail, SendMail } from './signup-email.js'
import { kindOf } from './workspace-kind.js'

export type Invite = { workspace: string; kind: 'work' | 'personal'; url: string }

const ABOUT = {
    work: 'Chief runs this workspace with a crew of AI agents. Once you join, you can chat with them and give them work.',
    personal: 'Butler runs this home with a Home Crew of AI agents. Once you join, you can chat with them and ask for help with things like meals, bills and the family calendar.',
}

export function inviteEmail(to: string, { workspace, kind, url }: Invite): Mail {
    const name = escapeHtml(workspace)
    return {
        to,
        subject: `You're invited to ${workspace}`,
        html: emailPage(`You're invited to ${name}`, kind === 'personal' ? 'butler' : 'chief', [
            `You've been invited to join <b>${name}</b> on Crew Cubed.`,
            ABOUT[kind],
            emailButton(escapeHtml(url), `Join ${name}`),
            "Sign in with this email address, and we'll email you a code.",
            "This invitation ends in 7 days. If you weren't expecting it, you can ignore this email.",
            `Questions? Write to ${emailLink('mailto:support@crewcubed.com', 'support@crewcubed.com')}.`,
            'The Crew Cubed Team',
        ]),
    }
}

type Org = OrgCall<'getWorkspace' | 'listWorkspaceMembers' | 'addWorkspaceMember'>
type Invited = { email: string; role: string; boxScope: string }

const invitedAnswer = z.object({ inviteUrl: z.string().nullable() })
const workspaceAnswer = z.looseObject({ name: z.string() })
const pendingAnswer = z.object({ invitations: z.array(z.object({ email: z.string(), role: z.string(), boxScope: z.string() })) })

// Invites, in our look when we can send mail. The platform's own email goes out whenever ours cannot.
export async function invite(org: Org, kv: KvCommand, sendMail: SendMail | null, workspaceId: number, body: Invited): Promise<void> {
    const ask = (notify: boolean) => org('addWorkspaceMember', { params: { workspaceId }, body: { ...body, notify } })
    if (!sendMail) return void (await ask(true))
    const { inviteUrl } = invitedAnswer.parse(await ask(false))
    try {
        if (!inviteUrl) throw new Error('no link')
        const [workspace, kind] = await Promise.all([org('getWorkspace', { params: { workspaceId } }), kindOf(kv, workspaceId)])
        await sendMail(inviteEmail(body.email, { workspace: workspaceAnswer.parse(workspace).name, kind, url: inviteUrl }), `invite:${inviteUrl}:${new Date().toISOString().slice(0, 16)}`)
    } catch (err) {
        console.error('[crew-cubed-service] invite: ours not sent', workspaceId, err instanceof Error ? err.message : 'unknown')
        await ask(true)
    }
}

// Pending invitations of a workspace we set up by hand, to send in our look: `<workspace id>:<address>`.
const TO_SEND = 'invite-email:v1:to-send'

export async function sendWaitingInvites(org: Org, kv: KvCommand, sendMail: SendMail | null): Promise<number> {
    if (!sendMail) return 0
    const waiting = await kv(['SMEMBERS', TO_SEND])
    let sent = 0
    for (const entry of Array.isArray(waiting) ? waiting.map(String) : []) {
        const [id = '', email = ''] = entry.split(/:(.*)/)
        // Taken off first: one that fails is not sent again and again.
        await kv(['SREM', TO_SEND, entry])
        const { invitations } = pendingAnswer.parse(await org('listWorkspaceMembers', { params: { workspaceId: Number(id) } }))
        const pending = invitations.find(invitation => invitation.email.toLowerCase() === email.toLowerCase())
        if (!pending) continue
        await invite(org, kv, sendMail, Number(id), { email: pending.email, role: pending.role, boxScope: pending.boxScope })
        sent++
    }
    return sent
}

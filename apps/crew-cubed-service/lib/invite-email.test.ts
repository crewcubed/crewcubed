import { describe, expect, it } from 'vitest'

import type { OrgCall } from './hub.js'
import { invite, inviteEmail, sendWaitingInvites } from './invite-email.js'

const url = 'https://app.crewcubed.com/invite/1'

describe('the invitation email', () => {
    it('shows Butler for a home and says nothing of a business', () => {
        const mail = inviteEmail('sam@example.com', { workspace: 'My Home', kind: 'personal', url })
        expect(mail.subject).toBe("You're invited to My Home")
        expect(mail.html).toContain('/butler.png')
        expect(mail.html).toContain(`href="${url}"`)
        expect(mail.html).not.toMatch(/business|coworker|rerun/i)
    })

    it('shows Chief for work', () => {
        const mail = inviteEmail('sam@example.com', { workspace: 'Shop', kind: 'work', url })
        expect(mail.html).toContain('/chief.png')
        expect(mail.html).not.toContain('Butler')
    })

    it('escapes the name a person gave the workspace', () => {
        expect(inviteEmail('sam@example.com', { workspace: '<b>x</b>', kind: 'work', url }).html).not.toContain('<b>x</b> on')
    })
})

function world({ inviteUrl = url as string | null, waiting = [] as string[], mailFails = false } = {}) {
    const asked: unknown[] = []
    const mails: { to: string; subject: string }[] = []
    const org = (async (operation, input) => {
        if (operation === 'getWorkspace') return { name: "Sam's Home" }
        if (operation === 'listWorkspaceMembers') return { members: [], invitations: [{ email: 'sam@example.com', role: 'admin', boxScope: 'all' }] }
        asked.push(input?.body)
        return { email: 'sam@example.com', inviteUrl }
    }) as OrgCall
    const kv = async ([name, , field]: (string | number)[]) => {
        if (name === 'SMEMBERS') return [...waiting]
        if (name === 'SREM') return waiting.splice(waiting.indexOf(String(field)), 1).length
        return field === '7' || field === 7 ? 'personal' : null
    }
    const sendMail = async (mail: { to: string; subject: string }) => {
        if (mailFails) throw new Error('down')
        mails.push(mail)
    }
    return { org, kv, sendMail, asked, mails, waiting }
}
const sam = { email: 'sam@example.com', role: 'member', boxScope: 'all' }

describe('sending an invitation', () => {
    it('sends ours alone', async () => {
        const w = world()
        await invite(w.org, w.kv, w.sendMail, 7, sam)
        expect(w.asked).toEqual([{ ...sam, notify: false }])
        expect(w.mails).toMatchObject([{ to: 'sam@example.com', subject: "You're invited to Sam's Home" }])
    })

    it.each([{ mailFails: true }, { inviteUrl: null }])('falls back to the email of the platform (%o)', async trouble => {
        const w = world(trouble)
        await invite(w.org, w.kv, w.sendMail, 7, sam)
        expect(w.asked).toEqual([{ ...sam, notify: false }, { ...sam, notify: true }])
        expect(w.mails).toEqual([])
    })

    it('sends a waiting one once, with the role it was given, and drops one that is gone', async () => {
        const w = world({ waiting: ['7:sam@example.com', '7:gone@example.com'] })
        expect(await sendWaitingInvites(w.org, w.kv, w.sendMail)).toBe(1)
        expect(await sendWaitingInvites(w.org, w.kv, w.sendMail)).toBe(0)
        expect(w.asked).toEqual([{ email: 'sam@example.com', role: 'admin', boxScope: 'all', notify: false }])
        expect(w.mails).toHaveLength(1)
    })
})

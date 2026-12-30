import sharp from 'sharp'
import { beforeEach, describe, expect, it } from 'vitest'

import { forgetHubActionIds } from './hub-actions.js'
import { changeWorkspacePicture } from './workspace-picture.js'

const SAVE_ID = 'c'.repeat(42)
const photo = async () => (await sharp({ create: { width: 900, height: 600, channels: 3, background: '#2b8cf0' } }).jpeg().toBuffer()).toString('base64')

function world(answer: object = { ok: true }) {
    const saved: FormData[] = []
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const { pathname } = new URL(String(input))
        if (init?.method === 'POST') {
            saved.push(init.body as FormData)
            return new Response(`0:{"a":"$@1"}\n1:${JSON.stringify(answer)}\n`, { headers: { 'content-type': 'text/x-component' } })
        }
        if (pathname === '/') return new Response('<script src="/_next/static/x.js"></script>')
        if (pathname.endsWith('.js')) return new Response(`(0,p.createServerReference)("${SAVE_ID}",p.callServer,void 0,p.findSourceMapURL,"updateWorkspaceAction")`)
        return Response.json({ workspace: { name: 'The Shop' } })
    }) as typeof fetch
    const change = (image: string, admin = true) => changeWorkspacePicture({ workspaceId: 7, userId: 'u1', admin }, { origin: 'https://hub.test', token: 't', send }, { image })
    return { change, saved }
}

beforeEach(forgetHubActionIds)

describe("the workspace's picture, from the phone", () => {
    it('is saved square under the name the workspace has', async () => {
        const w = world()
        await w.change(await photo())
        expect(w.saved).toHaveLength(1)
        expect(w.saved[0]!.get('_1_name')).toBe('The Shop')
        const file = w.saved[0]!.get('_1_logoFile') as File
        const { width, height, format } = await sharp(await file.arrayBuffer()).metadata()
        expect([file.type, width, height, format]).toEqual(['image/png', 512, 512, 'png'])
    })

    it('is refused when it is no picture, or from somebody who is not an admin', async () => {
        const w = world()
        await expect(w.change(Buffer.from('not a picture').toString('base64'))).rejects.toThrow('could not be read')
        await expect(w.change(await photo(), false)).rejects.toThrow()
        expect(w.saved).toEqual([])
    })

    it('says so when the workspace did not take it', async () => {
        await expect(world({ ok: false, error: 'x', code: 'imageUnreadable' }).change(await photo())).rejects.toThrow('could not save')
    })
})

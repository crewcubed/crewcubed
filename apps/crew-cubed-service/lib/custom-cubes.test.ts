import sharp from 'sharp'
import { customCubeOf } from '@rerun/contracts'
import { beforeEach, describe, expect, it } from 'vitest'

import { CUBE_PICTURE_SIDE, cubePicture } from './cube-picture.js'
import { forgetHubActionIds } from './hub-actions.js'
import { handle } from './router.js'

const HUB = 'https://hub.test'
const KV = 'https://kv.test'
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_test', KV_REST_API_URL: KV, KV_REST_API_TOKEN: 't' }
const UPLOAD_ID = 'a'.repeat(42)
const WEAR_ID = 'b'.repeat(42)
const GIGI = '7f3c2a10-1b2c-4d5e-8f90-a1b2c3d4e5f6'
const CODE = '1.happy.chef.apron.mug.2b8cf0'

function world({ refuse = null as null | { ok: false; error: string; code?: string }, storeDown = false } = {}) {
    const hashes = new Map<string, Map<string, string>>()
    const counts = new Map<string, number>()
    const uploads: { args: unknown; file: File; auth: string | null; type: string | null }[] = []
    const worn: unknown[] = []
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const json = (data: unknown, status = 200) => Response.json(data, { status })
        if (url.origin === KV) {
            const [name, key, ...rest] = JSON.parse(String(init?.body)) as [string, string, ...string[]]
            if (name === 'INCR') counts.set(key, (counts.get(key) ?? 0) + 1)
            if (name === 'INCR') return json({ result: counts.get(key) })
            if (storeDown && name === 'HSET') return json({ error: 'down' }, 500)
            if (name === 'HSET') hashes.set(key, (hashes.get(key) ?? new Map<string, string>()).set(rest[0] as string, rest[1] as string))
            return json({ result: name === 'HMGET' ? rest.map(id => hashes.get(key)?.get(id) ?? null) : 1 })
        }
        if (url.pathname === '/' && (init?.method ?? 'GET') === 'GET') return new Response('<script src="/_next/static/chunks/x.js"></script>')
        if (url.pathname.endsWith('/x.js'))
            return new Response(`(0,p.createServerReference)("${UPLOAD_ID}",p.callServer,void 0,p.findSourceMapURL,"uploadCoworkerImageAction"),(0,p.createServerReference)("${WEAR_ID}",p.callServer,void 0,p.findSourceMapURL,"wearCoworkerImageAction")`)
        if (url.pathname === '/') {
            const headers = new Headers(init?.headers)
            const uploading = headers.get('next-action') === UPLOAD_ID
            if (uploading && init?.body instanceof FormData) uploads.push({ args: JSON.parse(String(init.body.get('0'))), file: init.body.get('_1_image') as File, auth: headers.get('authorization'), type: headers.get('content-type') })
            if (!uploading) worn.push(JSON.parse(String(init?.body)))
            const image = uploading ? { id: `upload-${GIGI}-${uploads.length}`, url: 'https://pictures.test/cube.webp' } : undefined
            return new Response(`0:{"a":"$@1","f":"","b":"build"}\n1:${JSON.stringify(refuse ?? { ok: true, look: { eyes: 'pill', mouth: 'smile', color: '#0f52ff', ...(image && { image, upload: image }) } })}\n`, { headers: { 'content-type': 'text/x-component' } })
        }
        if (url.pathname === '/api/v1/me') return json({ user: { id: 'u', email: null, name: null, avatarUrl: null }, workspace: { id: Number(new Headers(init?.headers).get('x-workspace-id')), name: 'W', iconUrl: null, plan: 'x', subscribed: true }, role: 'member', permissions: [] })
        if (url.pathname.includes('/workspaces/')) return json({ id: Number(url.pathname.split('/').at(-1)), name: 'W', status: 'active' })
        return json({}, 404)
    }) as typeof fetch
    const call = async (method: string, path: string, body?: unknown, workspace = 7) => {
        const res = await handle(new Request(`https://service.test${path}`, { method, headers: { authorization: 'Bearer person', 'x-workspace-id': String(workspace) }, ...(body !== undefined && { body: JSON.stringify(body) }) }), ENV, send)
        return { status: res.status, body: res.status === 204 ? undefined : ((await res.json()) as Record<string, any>) }
    }
    return { call, uploads, worn }
}

beforeEach(forgetHubActionIds)

describe('the picture of a custom cube', () => {
    it('is a clear square with the cube in its color', async () => {
        const { data, info } = await sharp(await cubePicture(customCubeOf(CODE)!)).raw().toBuffer({ resolveWithObject: true })
        expect([info.width, info.height, info.channels]).toEqual([CUBE_PICTURE_SIDE, CUBE_PICTURE_SIDE, 4])
        expect(data[3]).toBe(0)
        const blue = Array.from({ length: info.width * info.height }, (_, at) => at * 4).filter(at => data[at + 3] === 255 && data[at + 2]! > 200 && data[at]! < 90)
        expect(blue.length).toBeGreaterThan(15_000)
    })
})

describe('saving a custom cube', () => {
    it("gives the hub the picture with the person's session, and files the code under the picture it made", async () => {
        const { call, uploads } = world()
        const saved = await call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })
        expect(saved).toEqual({ status: 200, body: { code: CODE, image: { id: `upload-${GIGI}-1`, url: 'https://pictures.test/cube.webp' } } })
        expect(uploads).toHaveLength(1)
        expect(uploads[0]).toMatchObject({ args: [GIGI, '$K1'], auth: 'Bearer person', type: null })
        expect(uploads[0]!.file.type).toBe('image/png')
        expect((await call('POST', '/v1/custom-cubes', { imageIds: [`upload-${GIGI}-1`, 'other'] })).body).toEqual({ cubes: { [`upload-${GIGI}-1`]: CODE } })
    })

    it('keeps the code of each picture, whoever saved last', async () => {
        const { call } = world()
        await call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })
        await call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: '1.star.-.-.-.e83a7a' })
        expect((await call('POST', '/v1/custom-cubes', { imageIds: [`upload-${GIGI}-1`, `upload-${GIGI}-2`] })).body).toEqual({ cubes: { [`upload-${GIGI}-1`]: CODE, [`upload-${GIGI}-2`]: '1.star.-.-.-.e83a7a' } })
    })

    it('never answers the codes of another workspace', async () => {
        const { call } = world()
        await call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })
        expect((await call('POST', '/v1/custom-cubes', { imageIds: [`upload-${GIGI}-1`] }, 8)).body).toEqual({ cubes: {} })
    })

    it('uploads nothing for a cube it cannot draw or somebody who is no Crew Member', async () => {
        const { call, uploads } = world()
        expect((await call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: '1.happy.sombrero.-.-.2b8cf0' })).body?.error.code).toBe('badInput')
        expect((await call('PUT', '/v1/crew-members/nobody/custom-cube', { code: CODE })).body?.error.code).toBe('crewMemberNotFound')
        expect(uploads).toHaveLength(0)
    })

    it("files nothing when the hub refuses, and says why in people's words", async () => {
        const denied = world({ refuse: { ok: false, error: 'You do not have access to this coworker.' } })
        expect((await denied.call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })).body?.error.code).toBe('noBoxAccess')
        expect((await denied.call('POST', '/v1/custom-cubes', { imageIds: [`upload-${GIGI}-1`] })).body).toEqual({ cubes: {} })
        expect((await world({ refuse: { ok: false, error: 'x', code: 'notAuthenticated' } }).call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })).status).toBe(401)
        expect((await world({ refuse: { ok: false, error: 'x', code: 'missingPermission' } }).call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })).body?.error.code).toBe('noBoxAccess')
        expect((await world({ refuse: { ok: false, error: 'Choose an image.', code: 'chooseImage' } }).call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })).body?.error.code).toBe('hubUnavailable')
        expect((await world({ refuse: { ok: false, error: 'storage exploded' } }).call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })).body?.error.code).toBe('hubUnavailable')
    })

    it('says so when the code could not be filed, so the person saves again', async () => {
        const { call, uploads } = world({ storeDown: true })
        expect((await call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })).body?.error.code).toBe('storeUnavailable')
        expect(uploads).toHaveLength(1)
    })

    it('stops a person after 20 cubes in ten minutes', async () => {
        const { call, uploads } = world()
        for (let i = 0; i < 20; i++) expect((await call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: '1.star.-.-.-.e83a7a' })).status).toBe(200)
        expect((await call('PUT', `/v1/crew-members/${GIGI}/custom-cube`, { code: CODE })).status).toBe(429)
        expect(uploads).toHaveLength(20)
    })
})

describe('taking a custom cube off', () => {
    it('leaves the Crew Member without a picture, so a cube of ours shows', async () => {
        const { call, worn } = world()
        expect((await call('DELETE', `/v1/crew-members/${GIGI}/custom-cube`)).status).toBe(204)
        expect(worn).toEqual([[GIGI, null]])
    })
})

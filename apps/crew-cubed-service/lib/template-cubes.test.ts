import { customCubeOf } from '@rerun/contracts'
import { beforeEach, describe, expect, it } from 'vitest'

import { forgetHubActionIds } from './hub-actions.js'
import { HOME_CANDIDATES, HOME_TEMPLATES } from './home-crew.js'
import { TEMPLATE_CUBES, giveTemplateCubes } from './template-cubes.js'

const HUB = 'https://hub.test'
const UPLOAD_ID = 'a'.repeat(42)
const HAL = '7f3c2a10-1b2c-4d5e-8f90-a1b2c3d4e5f6'
const ROSIE = '8f3c2a10-1b2c-4d5e-8f90-a1b2c3d4e5f6'

function world({ refuse = null as null | { ok: false; error: string; code?: string }, crew = [{ id: HAL, name: 'Hal' }, { id: ROSIE, name: 'Rosie' }] } = {}) {
    const strings = new Map<string, string>()
    const hashes = new Map<string, Map<string, string>>()
    const uploads: unknown[] = []
    const kv = async ([name, key, ...rest]: (string | number)[]) => {
        if (name === 'SET') return strings.has(key as string) ? null : (strings.set(key as string, String(rest[0])), 'OK')
        if (name === 'HSET') return hashes.set(key as string, (hashes.get(key as string) ?? new Map<string, string>()).set(String(rest[0]), String(rest[1]))), 1
        if (name === 'HMGET') return rest.map(id => hashes.get(key as string)?.get(String(id)) ?? null)
        return null
    }
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        if (url.pathname === '/' && (init?.method ?? 'GET') === 'GET') return new Response('<script src="/_next/static/chunks/x.js"></script>')
        if (url.pathname.endsWith('/x.js')) return new Response(`(0,p.createServerReference)("${UPLOAD_ID}",p.callServer,void 0,p.findSourceMapURL,"uploadCoworkerImageAction")`)
        if (init?.body instanceof FormData) uploads.push(JSON.parse(String(init.body.get('0'))))
        const image = { id: `upload-${uploads.length}`, url: 'https://pictures.test/cube.webp' }
        return new Response(`0:{"a":"$@1","f":"","b":"build"}\n1:${JSON.stringify(refuse ?? { ok: true, look: { image, upload: image } })}\n`, { headers: { 'content-type': 'text/x-component' } })
    }) as typeof fetch
    const give = () => giveTemplateCubes(async () => ({ agents: crew }), kv, { workspaceId: 7 }, { origin: HUB, token: 'person', send })
    return { give, uploads, strings, hashes }
}

beforeEach(forgetHubActionIds)

describe('the cubes templates bring', () => {
    it('are codes our apps can draw, for names no library cube is kept for', () => {
        const members = [...HOME_TEMPLATES, ...HOME_CANDIDATES].flatMap(template => template.crew)
        expect(Object.keys(TEMPLATE_CUBES).length).toBeGreaterThan(0)
        for (const [name, code] of Object.entries(TEMPLATE_CUBES)) {
            expect(customCubeOf(code), name).not.toBeNull()
            expect(members.find(member => member.name === name)?.cube, name).toBeNull()
        }
        for (const member of members) expect(member.cube ?? member.look, member.name).toBeTruthy()
    })

    it("puts one on with the person's session, files its code, and leaves everybody else alone", async () => {
        const { give, uploads, hashes } = world()
        expect(await give()).toEqual({ dressed: 1, refused: 0 })
        expect(uploads).toEqual([[HAL, '$K1']])
        expect(hashes.get('custom-cubes:v1:7')?.get('upload-1')).toBe(TEMPLATE_CUBES.Hal)
        expect(hashes.get('template-cubes:v1:given:7')?.get(HAL)).toBe(TEMPLATE_CUBES.Hal)
    })

    it('does it once: not twice in five minutes, and never again for the same Crew Member', async () => {
        const { give, uploads, strings } = world()
        await give()
        expect(await give()).toBe('notNow')
        strings.clear()
        expect(await give()).toBe('none')
        expect(uploads).toHaveLength(1)
    })

    it('waits for somebody who may edit the Crew Member', async () => {
        const { give, hashes } = world({ refuse: { ok: false, error: 'no', code: 'boxManagerOnly' } })
        expect(await give()).toEqual({ dressed: 0, refused: 1 })
        expect(hashes.get('template-cubes:v1:given:7')).toBeUndefined()
    })

    it('does nothing where nobody is named for one', async () => {
        const { give, uploads } = world({ crew: [{ id: ROSIE, name: 'Rosie' }] })
        expect(await give()).toBe('none')
        expect(uploads).toEqual([])
    })
})

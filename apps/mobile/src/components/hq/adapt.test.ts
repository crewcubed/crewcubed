// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { CUBE_NAMES, lookWearingCube } from '@rerun/contracts'

import { CUBES, cubeOf } from '@/components/buddy/cubes'

import { hqFaceOf, hqFacesFrom, type HqBoard } from './adapt'
import bodies from './art/cube-bodies.json'
import { HQ_BODY_ART } from './art/bodies'
import { HQ_LIMB_ART } from './art/limbs'

const API = 'https://app.example.com'
const look = { eyes: 'dot', mouth: 'smile', color: '#2563eb' } as const

describe('hqFaceOf: how a Crew Member is drawn in Crew HQ on the phone', () => {
    it("draws a library cube on an organization's bucket from its own body art", () => {
        const image = { id: 'lib-grace', url: 'https://x.supabase.co/storage/v1/object/public/org/abc/grace.webp' }
        const face = hqFaceOf({ id: 'a1', look: { ...look, image } }, API)
        expect(face).toEqual({ source: HQ_BODY_ART.grace, whole: true, kind: 'cube', body: expect.objectContaining((({ colour: _c, ...box }) => box)(bodies.cubes.Grace)), colour: bodies.cubes.Grace.colour, limbs: HQ_LIMB_ART.grace })
    })

    it('draws a cube a customer made from its parts, and its picture as a photo until the code is known', () => {
        const image = { id: 'upload-a1-1', url: 'https://x.supabase.co/u.webp' }
        const wearer = { id: 'a1', look: { ...look, image, upload: image } }
        const face = hqFaceOf(wearer, API, {}, { 'upload-a1-1': '1.happy.chef.-.mug.f26a1b' })
        expect(face).toMatchObject({ kind: 'cube', colour: '#f26a1b', whole: true, custom: { face: 'happy', hat: 'chef', held: 'mug' } })
        expect(hqFaceOf(wearer, API).kind).toBe('upload')
        expect(hqFaceOf(wearer, API, {}, { 'upload-a1-1': '9.later' }).kind).toBe('upload')
    })

    it('draws a cube the hub serves under /coworker-images/ from the bundle', () => {
        const face = hqFaceOf({ id: 'a1', look: { ...look, image: { id: 'base', url: '/coworker-images/cube-grace.png' } } }, API)
        expect(face.kind).toBe('cube')
        expect(face.source).toBe(HQ_BODY_ART.grace)
        expect(face.limbs).toBe(HQ_LIMB_ART.grace)
    })

    it('draws a library picture named after a cube as that cube, with its own arms and legs', () => {
        const image = { id: 'lib-9', url: 'https://x.supabase.co/storage/v1/object/public/coworker-images/org/library/9930f16b.webp' }
        const face = hqFaceOf({ id: 'a1', look: { ...look, image } }, API, { 'lib-9': ' Grace ' })
        expect(face.source).toBe(HQ_BODY_ART.grace)
        expect(face.limbs).toBe(HQ_LIMB_ART.grace)
        expect(hqFaceOf({ id: 'a1', look: { ...look, image } }, API, { 'lib-9': 'Sunset' }).limbs).toBeNull()
        const chief = hqFaceOf({ id: 'a1', look: { ...look, image } }, API, { 'lib-9': 'Chief of Staff' })
        expect(chief.limbs).toBe(HQ_LIMB_ART.chief)
        expect(chief.body).toEqual(bodies.cubes.Chief)
    })

    it("draws a picked cube from its own body art, whole, with its own arms and legs", () => {
        for (const name of CUBE_NAMES) {
            const index = CUBES.findIndex(cube => cube.name === name)
            const face = hqFaceOf({ id: 'a1', look: lookWearingCube({ ...look }, index) }, API)
            expect(face.whole).toBe(true)
            expect(face.source).toBe(HQ_BODY_ART[name.toLowerCase()])
            expect(face.limbs).toBe(HQ_LIMB_ART[name.toLowerCase()])
        }
        expect(Object.keys(HQ_BODY_ART)).toHaveLength(CUBE_NAMES.length)
    })

    it('has limb art for every bundled cube', () => {
        for (const cube of CUBES) expect(HQ_LIMB_ART[cube.name.toLowerCase()]).toBeDefined()
        expect(HQ_LIMB_ART.chief).toBeDefined()
    })

    it('frames only a picture uploaded for this Crew Member', () => {
        const upload = { id: 'up-1', url: 'https://x.supabase.co/storage/v1/object/public/org/abc/uploads/me.jpg' }
        const face = hqFaceOf({ id: 'a1', look: { ...look, image: upload, upload } }, API)
        expect(face).toEqual({ source: upload.url, kind: 'upload', body: bodies.fallback, colour: '#2563eb', limbs: null })
    })

    it('frames an upload even when its file is named like a cube', () => {
        const upload = { id: 'up-2', url: 'https://x.supabase.co/storage/v1/object/public/org/abc/grace.webp' }
        expect(hqFaceOf({ id: 'a1', look: { ...look, image: upload, upload } }, API).kind).toBe('upload')
    })

    it('draws a library picture that is not a bundled cube as a cube from its address, with the fallback body', () => {
        const kept = { id: 'up-3', url: 'https://x.supabase.co/storage/v1/object/public/org/abc/uploads/old.jpg' }
        const image = { id: 'lib-mascot', url: 'https://x.supabase.co/storage/v1/object/public/org/abc/mascot-7.webp' }
        const face = hqFaceOf({ id: 'a1', look: { ...look, image, upload: kept } }, API)
        expect(face).toEqual({ source: image.url, kind: 'cube', body: bodies.fallback, colour: '#2563eb', limbs: null, asDrawn: true })
    })

    it('draws Butler as himself before the names of the library pictures are known', () => {
        const image = { id: 'lib-9', url: 'https://x.supabase.co/storage/v1/object/public/coworker-images/org/library/9930f16b.webp' }
        const board = { coworkers: [{ id: 'b1', name: 'Butler', look: { ...look, color: '#00b862', image } }], boxes: [], chiefOfStaff: null, workspaceName: null, healthy: true } as unknown as HqBoard
        expect(hqFacesFrom(board, API).get('b1')).toMatchObject({ source: HQ_BODY_ART.butler, limbs: HQ_LIMB_ART.butler })
    })

    it('draws a Crew Member with no picture as its hashed cube', () => {
        const face = hqFaceOf({ id: 'agent-42', look: null }, API)
        const cube = cubeOf('agent-42', null)
        expect(face.kind).toBe('cube')
        expect(face.source).toBe(HQ_BODY_ART[cube.name.toLowerCase()])
        expect(face.colour).toBe((bodies.cubes as Record<string, { colour: string }>)[cube.name]?.colour ?? '#64748b')
    })
})

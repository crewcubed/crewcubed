import { describe, expect, it, vi } from 'vitest'

import { coreTemplates, offeredTemplates, plainCoreCrewFirst } from './depts.js'
import { catalog, installTemplate } from './handlers.js'
import type { OrgCall } from './hub.js'

vi.mock('../catalog/library.js', () => ({ LIBRARY_COPIES: { 't-copy': 'executive-assistant', 't-staged': 'hr-manager' } }))

const template = (id: string, name: string, reach: 'all' | 'internal' | number[] = 'all') => ({ id, name, description: `${name} line`, coworkers: [{ name, role: 'Role' }], sourceWorkspaceId: 1, reach: Array.isArray(reach) ? { kind: 'chosen', workspaceIds: reach } : { kind: reach }, installCount: 0, capturedAt: 'x' })

function stubOrg() {
    const installs: unknown[] = []
    const org = (async (operation, input) => {
        if (operation === 'listTemplates') return { data: [template('t-core', 'Core Crew · Barbershops'), template('t-copy', 'Executive Assistant'), template('t-staged', 'HR Manager', 'internal')] }
        if (operation === 'listBoxes') return { boxes: [{ id: 'b1', name: 'Front Desk', coworkerCount: 0 }] }
        if (operation === 'installTemplates') {
            installs.push(input?.body)
            return { installed: [{ templateId: 't-copy', coworkerIds: ['c9'], alreadyInstalled: false }] }
        }
        throw new Error(`unexpected ${operation}`)
    }) as OrgCall
    return { org, installs }
}

describe('a Core Crew from the phone', () => {
    it('arrives in its own cubes', async () => {
        const given: unknown[] = []
        const org = (async (operation, input) => {
            if (operation === 'listTemplates') return { data: [template('t-core', 'Core Crew')] }
            if (operation === 'listBoxes') return { boxes: [{ id: 'b1', name: 'Front Desk', coworkerCount: 0 }] }
            if (operation === 'installTemplates') return { installed: [{ templateId: 't-core', coworkerIds: ['c1'], alreadyInstalled: false }] }
            if (operation === 'listCoworkerImages') return { images: [{ id: 'i1', name: 'Gem' }] }
            if (operation === 'listCoworkers') return { agents: [{ id: 'c1', name: 'Callie' }] }
            return given.push([operation, input?.params?.coworkerId, input?.body])
        }) as OrgCall
        await installTemplate(org, { workspaceId: 7, userId: 'u1', admin: true }, { templateId: 't-core' })
        expect(given).toEqual([['updateCoworker', 'c1', { imageId: 'i1' }]])
    })
})

const admin = { workspaceId: 7, userId: 'u1', admin: true }

describe('our copies of the library', () => {
    it('keeps the copies out of the Core Crew, and a staged copy out of both', async () => {
        const { org } = stubOrg()
        expect((await coreTemplates(org, 7)).map(entry => entry.id)).toEqual(['t-core'])
        expect((await offeredTemplates(org, 7)).library).toEqual([{ id: 't-copy', slug: 'executive-assistant' }])
    })

    it('lists the copies in the catalog by their Rerun slug', async () => {
        const answer = await catalog(stubOrg().org, 7)
        expect(answer.core.map(entry => entry.id)).toEqual(['t-core'])
        expect(answer.library).toEqual([{ id: 't-copy', slug: 'executive-assistant' }])
    })

    it('offers a template opened to chosen workspaces in those only', async () => {
        const org = (async operation => {
            if (operation === 'listTemplates') return { data: [template('t-home', 'Home Crew', [8]), template('t-staged-home', 'Home Crew · Pets', 'internal')] }
            throw new Error(`unexpected ${operation}`)
        }) as OrgCall
        expect((await catalog(org, 8, 'personal')).core.map(entry => entry.id)).toEqual(['t-home'])
        expect((await catalog(org, 7, 'personal')).core).toEqual([])
        expect((await catalog(org, 8, 'work')).core).toEqual([])
        await expect(installTemplate(org, admin, { templateId: 't-home' }, 'personal')).rejects.toMatchObject({ code: 'notInCatalog' })
    })

    it('installs a copy like a Core Crew template', async () => {
        const { org, installs } = stubOrg()
        expect(await installTemplate(org, admin, { templateId: 't-copy' })).toEqual({ templateId: 't-copy', deptId: 'b1', memberIds: ['c9'], warnings: [] })
        expect(installs).toEqual([{ templates: [{ id: 't-copy', box: 'Front Desk' }] }])
    })

    it('refuses a copy still staged for our team only', async () => {
        await expect(installTemplate(stubOrg().org, admin, { templateId: 't-staged' })).rejects.toMatchObject({ code: 'notInCatalog' })
    })
})

describe('the library map', () => {
    it('copies each Rerun template once', async () => {
        const actual = await vi.importActual<{ LIBRARY_COPIES: Record<string, string> }>('../catalog/library.js')
        const slugs = Object.values(actual.LIBRARY_COPIES)
        expect(new Set(slugs).size).toBe(slugs.length)
        for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    })
})

describe('plainCoreCrewFirst', () => {
    it('puts the plain Core Crew first and keeps the others in order', () => {
        const names = ['Core Crew · Barbershops', 'Core Crew · Agencies', 'Core Crew'].map(name => ({ name }))
        expect(plainCoreCrewFirst(names).map(entry => entry.name)).toEqual(['Core Crew', 'Core Crew · Barbershops', 'Core Crew · Agencies'])
    })
})

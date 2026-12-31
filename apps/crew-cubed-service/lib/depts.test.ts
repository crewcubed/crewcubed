import type { OrganizationTemplate } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'

import { listed, withoutThoseHere } from './depts.js'

const template = (id: string, ...names: string[]): OrganizationTemplate => ({ id, name: id, description: '', coworkers: names.map(name => ({ name, role: '' })), sourceWorkspaceId: 1, reach: { kind: 'all' }, installCount: 0, capturedAt: '2026-12-31T00:00:00Z' })
const HOME = template('home', 'Holly', 'Penny', 'Roxy')
const OFFERED = [HOME, template('holly', 'Holly'), template('penny', 'Penny'), template('roxy', 'Roxy')]
const here = (...names: string[]) => new Set(names)

describe('a home has one of each Crew Member', () => {
    it('adds the whole Home Crew where nobody of it is', () => {
        expect(withoutThoseHere(HOME, OFFERED, here('butler'))).toEqual(['home'])
        expect(withoutThoseHere(OFFERED[2]!, OFFERED, here('holly'))).toEqual(['penny'])
    })
    it('adds only who is missing, one by one', () => {
        expect(withoutThoseHere(HOME, OFFERED, here('butler', 'penny'))).toEqual(['holly', 'roxy'])
    })
    it('adds nobody who is here already', () => {
        expect(withoutThoseHere(OFFERED[2]!, OFFERED, here('penny'))).toEqual([])
        expect(withoutThoseHere(HOME, OFFERED, here('holly', 'penny', 'roxy'))).toEqual([])
    })
    it('adds the whole when somebody missing has no template of their own', () => {
        expect(withoutThoseHere(HOME, OFFERED.slice(0, 2), here('penny'))).toEqual(['home'])
    })
    it('names them in a sentence', () => {
        expect([listed(['Penny']), listed(['Holly', 'Penny']), listed(['Holly', 'Penny', 'Roxy'])]).toEqual(['Penny', 'Holly and Penny', 'Holly, Penny and Roxy'])
    })
})

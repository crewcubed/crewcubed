import { describe, expect, it } from 'vitest'

import { CREW_CUBED_SERVICE_ERROR_CODES, CREW_CUBED_SERVICE_STATUS, cleanPins, crewCubedServiceApi, installCoreTemplateSchema, newDeptSchema, PINS_MAX, savePinsSchema, sameDeptName } from './crew-cubed-service.js'

describe('the Crew Cubed service contract', () => {
    it('gives every error code an HTTP status', () => {
        for (const code of CREW_CUBED_SERVICE_ERROR_CODES) expect(CREW_CUBED_SERVICE_STATUS[code]).toBeGreaterThanOrEqual(400)
    })

    it('keeps every path under /v1', () => {
        for (const e of Object.values(crewCubedServiceApi)) expect(e.path.startsWith('/v1/')).toBe(true)
    })

    it('lets only admins write, but anyone saves templates, pins, app sign-ins, share links and custom cubes', () => {
        for (const [name, e] of Object.entries(crewCubedServiceApi)) expect(e.admin).toBe(e.method !== 'GET' && !['saveAsTemplate', 'savePins', 'markSignedIn', 'lendAccount', 'markVaultSignedIn', 'copyLink', 'shareCrewMember', 'wrapShare', 'addShare', 'revokeShare', 'readCustomCubes', 'saveCustomCube', 'takeOffCustomCube'].includes(name))
    })

    it('trims Dept. names and refuses an empty one', () => {
        expect(newDeptSchema.parse({ name: '  Sales  ' }).name).toBe('Sales')
        expect(newDeptSchema.safeParse({ name: '   ' }).success).toBe(false)
    })

    it('compares Dept. names as the hub does', () => {
        expect(sameDeptName(' Sales', 'sales ')).toBe(true)
        expect(sameDeptName('Sales', 'Support')).toBe(false)
    })

    it('needs a template to install, and takes a Dept. when one is picked', () => {
        expect(installCoreTemplateSchema.safeParse({ deptId: 'b1' }).success).toBe(false)
        expect(installCoreTemplateSchema.safeParse({ templateId: 't1' }).success).toBe(true)
        expect(installCoreTemplateSchema.safeParse({ templateId: 't1', deptId: '' }).success).toBe(false)
    })

    it('keeps pins to agent ids, each once, never the Chief of Staff', () => {
        expect(cleanPins(['a', 'foreman', 'b', 'a', 'chief-of-staff'])).toEqual(['a', 'b'])
    })

    it('refuses too many pins, an empty id or a long one', () => {
        expect(savePinsSchema.safeParse({ pins: Array.from({ length: PINS_MAX + 1 }, (_, i) => `a${i}`), version: 0 }).success).toBe(false)
        expect(savePinsSchema.safeParse({ pins: [''], version: 0 }).success).toBe(false)
        expect(savePinsSchema.safeParse({ pins: ['x'.repeat(65)], version: 0 }).success).toBe(false)
        expect(savePinsSchema.safeParse({ pins: ['a'], version: -1 }).success).toBe(false)
    })
})

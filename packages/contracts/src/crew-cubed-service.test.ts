import { describe, expect, it } from 'vitest'

import { CREW_CUBED_SERVICE_ERROR_CODES, CREW_CUBED_SERVICE_STATUS, crewCubedServiceApi, installCoreTemplateSchema, newDeptSchema, sameDeptName } from './crew-cubed-service.js'

describe('the Crew Cubed service contract', () => {
    it('gives every error code an HTTP status', () => {
        for (const code of CREW_CUBED_SERVICE_ERROR_CODES) expect(CREW_CUBED_SERVICE_STATUS[code]).toBeGreaterThanOrEqual(400)
    })

    it('keeps every path under /v1', () => {
        for (const e of Object.values(crewCubedServiceApi)) expect(e.path.startsWith('/v1/')).toBe(true)
    })

    it('lets only admins write, but the organization team saves templates', () => {
        for (const [name, e] of Object.entries(crewCubedServiceApi)) expect(e.admin).toBe(e.method !== 'GET' && name !== 'saveAsTemplate')
    })

    it('trims Dept. names and refuses an empty one', () => {
        expect(newDeptSchema.parse({ name: '  Sales  ' }).name).toBe('Sales')
        expect(newDeptSchema.safeParse({ name: '   ' }).success).toBe(false)
    })

    it('compares Dept. names as the hub does', () => {
        expect(sameDeptName(' Sales', 'sales ')).toBe(true)
        expect(sameDeptName('Sales', 'Support')).toBe(false)
    })

    it('needs a template and a Dept. to install', () => {
        expect(installCoreTemplateSchema.safeParse({ templateId: 't1' }).success).toBe(false)
    })
})

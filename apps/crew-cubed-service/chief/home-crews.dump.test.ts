// [CREW-CUBED] Not a test of anything: it writes what chief/build_home_crew.py reads. Skipped unless asked for:
//
//     HOME_CREW_OUT=/some/folder node_modules/.bin/vitest run chief/home-crews.dump.test.ts
//
// One file per template, each Crew Member with its instructions already written (lib/home-crew.ts homeSoul).
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { HOME_CREW, HOME_CREW_NAME, HOME_SINGLES, HOME_TEMPLATES, homeSkillFile, homeSoul, type HomeCrewMember } from '../lib/home-crew.js'

const out = process.env.HOME_CREW_OUT
const fileOf = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.json`
const built = (crew: HomeCrewMember[]) => crew.map(member => ({ name: member.name, cube: member.cube, role: member.role, dept: member.dept, description: member.description, connectors: member.connectors, soul: homeSoul(member), routine: member.routine, skills: (member.skills ?? []).map(homeSkillFile), toolSkills: member.toolSkills ?? [] }))

describe.skipIf(!out)('the files the Template Studio is built from', () => {
    it('writes one per Personal template', () => {
        const folder = out as string
        mkdirSync(folder, { recursive: true })
        const all = [{ name: HOME_CREW_NAME, crew: built(HOME_CREW) }, ...HOME_TEMPLATES.map(template => ({ name: template.name, summary: template.description, ...(HOME_SINGLES.includes(template) && { capturedFrom: HOME_CREW_NAME }), crew: built(template.crew) }))]
        for (const template of all) writeFileSync(join(folder, fileOf(template.name)), `${JSON.stringify(template, null, 2)}\n`)
        expect(all).toHaveLength(1 + HOME_TEMPLATES.length)
    })
})

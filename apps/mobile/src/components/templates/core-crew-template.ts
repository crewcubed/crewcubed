// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Core Crew template from the Crew Cubed service, shaped as the library's own templates so the same
// card draws it. The catalog carries names and roles only: no skills, tools or setup time.
import type { CoreCrewTemplate, TemplateAgent } from '@rerun/contracts'

import type { PhoneTemplate } from '@/data/crew-cubed-templates'

// A Home Crew of a Personal workspace keeps its own name too.
const CORE_CREW_TITLE = /^(core|home) crew\s*(·|$)/i

const agentKeyOf = (name: string, index: number) => `m${index}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')}`.replace(/_+$/, '')

export const coreCrewSlug = (id: string) => `core-${id}`

export function coreCrewAsTemplate(item: CoreCrewTemplate): PhoneTemplate {
    const agents: TemplateAgent[] = item.members.map((member, index) => ({
        key: agentKeyOf(member.name, index),
        name: member.name,
        role: member.role,
        description: '',
        connectorSlugs: [],
        setupRequired: null,
        skills: [],
        schedules: [],
        triggers: [],
        tools: [],
    }))
    return {
        id: item.id,
        slug: coreCrewSlug(item.id),
        title: CORE_CREW_TITLE.test(item.name) ? item.name : `Core Crew · ${item.name}`,
        tagline: item.description,
        longDescription: item.description,
        category: 'other',
        tags: [],
        setupMinutes: 0,
        featured: false,
        agents,
        connectors: [],
        publishedAt: null,
    }
}

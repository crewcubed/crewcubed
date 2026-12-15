// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The building's fixture data, the same shapes as the desktop's e2e/crew-hub-fixture.mjs (`crew30`: 30
// Crew Members in 8 Depts., cubes worn as the hub serves them): for the phone's tests and its
// development-only `/crew-hq-demo` route, which shows Crew HQ without signing in.

import { CUBE_NAMES, lookWearingCube, type AgentStatus, type Box } from '@rerun/contracts'

import type { HomeCoworker } from '@/components/home/board'

const STATUSES: readonly AgentStatus[] = ['working', 'idle', 'waiting_human', 'error', 'working', 'idle']
const NAMES = ['Sales', 'Support', null, 'Marketing', 'Ops', 'Finance', 'Legal', 'Design', 'Hiring', 'Research', 'Success', 'Product']
const FIRST = ['Ava', 'Max', 'Iris', 'Theo', 'Nina', 'Ruby', 'Zed', 'Lou', 'Kai', 'Mara']

export function hqFixture(boxCount = 8, agentCount = 30): { boxes: Box[]; coworkers: HomeCoworker[] } {
    const boxes: Box[] = Array.from({ length: boxCount }, (_, i) => ({ id: `box-${i}`, name: NAMES[i % NAMES.length] ?? null, createdAt: `2026-01-01T00:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}Z`, managed: true }))
    const coworkers: HomeCoworker[] = Array.from({ length: agentCount }, (_, i) => {
        const cube = (i + Math.floor(i / boxCount) * 7) % CUBE_NAMES.length
        return {
            id: `agent-${i}`,
            name: `${FIRST[i % FIRST.length]} ${i}`,
            handle: null,
            description: null,
            status: STATUSES[i % STATUSES.length],
            paused: i === agentCount - 1,
            spaceId: boxes[i % boxCount].id,
            latest: null,
            pending: 0,
            generalSessionId: null,
            look: i % 4 === 3 ? null : lookWearingCube({ eyes: 'dot', mouth: 'smile', color: '#3fa7ff', image: { id: `img-${i}`, url: `/coworker-images/cube-${CUBE_NAMES[cube].toLowerCase()}.png` } }, cube),
        }
    })
    return { boxes, coworkers }
}

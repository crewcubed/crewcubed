// [CREW-CUBED] Template cards. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A coworker installed from a template wears the cube its card showed (docs/crew-cubed/template-cards.md,
// T3), as on the desktop app: a coworker the board shows for the first time is looked up a minute
// later (so the template's other coworkers are there too), and dressed once if it came from a template
// and has neither a library picture nor a picked cube. The first board this build reads is only recorded.

import { bestEffort, lookWearingCube, pickedCubeIndex, noteSeenCoworkers, templateCubesToWear, type BoardAgent } from '@rerun/contracts'
import { Directory, File, Paths } from 'expo-file-system'
import { useEffect } from 'react'

import { fetchBoard, fetchBoardAgents } from '@/api/board'
import type { Caller } from '@/api/client'
import { fetchSavedCoworkerLook, setCoworkerLook } from '@/api/coworker'
import { hashedLook } from '@/components/coworker/CoworkerLookEditor'
import { loadHub } from '@/data/hub-store'
import { boardKey } from '@/data/useBoard'

const SETTLE_MS = 60_000

const folder = () => new Directory(Paths.document, 'crew-cubed-seen-coworkers')
const fileOf = (workspaceId: number) => new File(folder(), `${workspaceId}.json`)
const scheduled = new Map<number, Set<string>>()
const timers = new Map<number, ReturnType<typeof setTimeout>>()

function readSeen(workspaceId: number): string[] | null {
    try {
        const file = fileOf(workspaceId)
        if (!file.exists) return null
        const parsed: unknown = JSON.parse(file.textSync())
        return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : null
    } catch {
        return null
    }
}

function writeSeen(workspaceId: number, ids: string[]) {
    try {
        folder().create({ intermediates: true, idempotent: true })
        fileOf(workspaceId).write(JSON.stringify(ids))
    } catch {}
}

async function dress(caller: Caller): Promise<void> {
    const ids = scheduled.get(caller.workspaceId)
    scheduled.delete(caller.workspaceId)
    if (!ids) return
    const agents = await fetchBoardAgents(caller)
    for (const { id, cube } of templateCubesToWear(agents, ids)) {
        const saved = (await fetchSavedCoworkerLook(caller, id)) ?? hashedLook(id)
        if (saved.image || pickedCubeIndex(saved) !== null) continue
        await setCoworkerLook(caller, id, lookWearingCube(saved, cube))
    }
    writeSeen(caller.workspaceId, [...new Set([...(readSeen(caller.workspaceId) ?? []), ...ids])])
    await loadHub(boardKey(caller.workspaceId), () => fetchBoard(caller), undefined, { again: true })
}

// A coworker stays off the saved list until it has been looked up: one the app closed on is looked
// up again next time.
export function useTemplateCubes(caller: Caller | null, agents: readonly BoardAgent[] | undefined, fresh: boolean) {
    const workspaceId = caller?.workspaceId
    const accessToken = caller?.accessToken
    useEffect(() => {
        if (!fresh || !agents || workspaceId === undefined || !accessToken) return
        const current = agents.map(agent => agent.id)
        const seen = readSeen(workspaceId)
        if (!seen) return writeSeen(workspaceId, noteSeenCoworkers(null, current).seen)
        const waiting = scheduled.get(workspaceId) ?? new Set<string>()
        const newcomers = noteSeenCoworkers(seen, current).fresh.filter(id => !waiting.has(id))
        if (newcomers.length === 0) return
        for (const id of newcomers) waiting.add(id)
        scheduled.set(workspaceId, waiting)
        clearTimeout(timers.get(workspaceId))
        timers.set(
            workspaceId,
            setTimeout(() => bestEffort(dress({ accessToken, workspaceId }), 'mobile.templateCubes'), SETTLE_MS)
        )
    }, [agents, fresh, workspaceId, accessToken])
}

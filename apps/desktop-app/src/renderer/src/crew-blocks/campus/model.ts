// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// From a snapshot to what the 3D town draws: the model and the picture tiles. Pure, so it is tested
// in Node. The list moved to hq/list.ts; this file goes with the rest of the 3D code (crew-hq.md, step 4).

import { hashedBuddyLook } from '@rerun/ui/iso-grid/buddy-look'
import { campusFrom, type Campus } from '../../../../shared/crew-blocks/campus'
import { LOBBY_SPOTS } from '../../../../shared/crew-blocks/routes'
import { sceneFrom } from '../../../../shared/crew-blocks/scene'
import { fill, type BlocksStrings } from '../../../../shared/crew-blocks/strings'
import { HQ_THEME, themeFor } from '../../../../shared/crew-blocks/themes'
import { CHIEF_ID, HQ_KEY, type Snapshot, type SnapshotAgent } from '../../../../shared/crew-blocks/types'
import type { AgentInfo, BuildingInfo, CampusModel, HqRoom } from './build'

// An agent's picture for the atlas; an upload is drawn flat, a cutout as it is.
export type Tile = { agentId: string; dataUrl: string; flat: boolean }
type CampusView = {
    campus: Campus
    model: CampusModel
    tiles: Tile[]
}

function buddyColour(agent: SnapshotAgent): number {
    const colour = agent.look?.color
    if (colour && /^#[0-9a-f]{6}$/i.test(colour)) return parseInt(colour.slice(1), 16)
    return parseInt(hashedBuddyLook(agent.id).color.slice(1), 16)
}

const HQ_ROOMS: Partial<Record<string, HqRoom>> = { lobby: 'lobby', mail: 'mail', lounge: 'lounge' }

export function campusView(snapshot: Snapshot, strings: BlocksStrings, chiefPicture: string): CampusView {
    const campus = campusFrom(snapshot, { untitledBox: strings.unnamedBox })
    const scene = sceneFrom(campus)

    const buildings = new Map<string, BuildingInfo>()
    const lobbyFull = snapshot.pending - LOBBY_SPOTS
    buildings.set(HQ_KEY, { sign: lobbyFull > 0 ? `${strings.hq} · ${fill(strings.waitingMore, { n: lobbyFull })}` : strings.hq, theme: HQ_THEME, worst: null, hqRooms: campus.hq.floors.map((floor) => HQ_ROOMS[floor]).filter((room): room is HqRoom => !!room) })
    for (const building of campus.buildings) {
        const more = building.overflow.length
        buildings.set(building.key, {
            sign: more > 0 ? `${building.label} · ${fill(strings.more, { n: more })}` : building.label,
            theme: themeFor(building.boxId),
            worst: building.counts.error > 0 ? 'error' : building.counts.waiting > 0 ? 'waiting' : null,
            hqRooms: [],
        })
    }

    const rerunChief = snapshot.chief?.agentId === CHIEF_ID ? snapshot.chief : null
    const agents = new Map<string, AgentInfo>(rerunChief ? [[CHIEF_ID, { status: rerunChief.status, buddyColour: 0x4a35ec }]] : [])
    for (const agent of snapshot.agents) agents.set(agent.id, { status: agent.status, buddyColour: buddyColour(agent) })

    const tiles: Tile[] = rerunChief ? [{ agentId: CHIEF_ID, dataUrl: chiefPicture, flat: false }] : []
    for (const agent of snapshot.agents) if (agent.pictureTile && agent.pictureKind !== 'buddy') tiles.push({ agentId: agent.id, dataUrl: agent.pictureTile, flat: agent.pictureKind === 'upload' })

    // [CREW-CUBED] The rest of the Crew HQ Box sits in Crew HQ, which is no Box building of its own.
    const inHqTeam = new Set([...campus.hq.team.map((seat) => seat.agentId), ...campus.hq.teamOverflow])
    const buildingOf = new Map<string, string>([...(campus.hq.chief ? [[campus.hq.chief.agentId, HQ_KEY] as [string, string]] : []), ...campus.hq.four.map((seat): [string, string] => [seat.agentId, HQ_KEY]), ...[...inHqTeam].map((id): [string, string] => [id, HQ_KEY])])
    for (const building of campus.buildings) for (const agentId of [...building.seats.map((seat) => seat.agentId), ...building.overflow]) buildingOf.set(agentId, building.key)

    return { campus, model: { scene, buildings, agents, buildingOf, pending: snapshot.pending }, tiles }
}


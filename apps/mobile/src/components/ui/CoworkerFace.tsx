import { AgentBuddy } from '@/components/buddy/AgentBuddy' // [CREW-CUBED] cube agents
import type { CoworkerAct } from '@rerun/contracts'

import { ForemanOrb } from '@/components/orb/ForemanOrb'
import { moodOf } from '@/components/ui/CoworkerAvatar'
import type { Coworker } from '@/types/coworker'

// Framed on its block, the face fills its square: a little smaller than the slot, it keeps the weight
// of the three-quarter buddy it replaces.
const FACE_SHARE = 0.92

// A coworker's one face, as on the web, in its row, its chat, its card and Needs you: its block turned
// to face you, in its own colour and material, only its eyes saying what it is doing. The Chief of
// Staff, whom the apps call `foreman`, is its orb. `act`: what it plays, in place of its status.
export function CoworkerFace({ coworker, size, animated = true, act }: { coworker: Pick<Coworker, 'id' | 'kind' | 'status'>; size: number; animated?: boolean; act?: CoworkerAct }) {
    if (coworker.kind === 'foreman') return <ForemanOrb size={size * 0.86} state={coworker.status === 'working' ? 'thinking' : 'idle'} facing="right" animated={animated} style={{ margin: size * 0.07 }} />
    const face = Math.round(size * FACE_SHARE)
    const mood = moodOf(act === 'done' ? 'idle' : coworker.status) // [CREW-CUBED] cube agents: no act of their own, an awake one is only awake
    return <AgentBuddy agentId={coworker.id} size={face} mood={mood} animated={animated} style={{ margin: (size - face) / 2 }} /> // [CREW-CUBED] cube agents
}

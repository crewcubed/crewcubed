import type { CoworkerAct } from '@rerun/contracts'

import { AgentBuddy } from '@/components/buddy/AgentBuddy' // [CREW-CUBED] the cube agent, which holds no tool, not Rerun's FrontBuddy

const FACE_SIZE = 30

/** The coworker at the start of the line that says what it is doing. */
export function ChatFace({ agentId, act }: { agentId: string; act: CoworkerAct }) {
    return <AgentBuddy agentId={agentId} size={FACE_SIZE} mood={act === 'rest' ? 'idle' : 'working'} />
}

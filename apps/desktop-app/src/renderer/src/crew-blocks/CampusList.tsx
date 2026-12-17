// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Every Crew Member as text: search, the ones that need you, then one group per Crew HQ group (Chief's
// Office, Executive Suite, each Dept., No Dept.).

import { CHIEF_STAR, hqFilterList } from '@rerun/contracts'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { fill, type BlocksStrings } from '../../../shared/crew-blocks/strings'
import type { Handoff } from '../../../shared/crew-blocks/types'
import type { ListAgent, ListBuilding } from './hq/list'

type Props = {
    buildings: readonly ListBuilding[]
    agents: ReadonlyMap<string, ListAgent>
    strings: BlocksStrings
    selectedId: string | null
    handoffs: readonly Handoff[]
    pending: number
    newBoxLabel: string
    boxMoreLabel: string
    onSelect(agentId: string): void
    onBuildingMenu(deptId: string): void
    onNewBox(): void
}

function Row({ agent, strings, selected, onSelect }: { agent: ListAgent; strings: BlocksStrings; selected: boolean; onSelect(id: string): void }) {
    return (
        <li>
            <button type="button" className={`campus-row ${selected ? 'is-selected' : ''}`} data-agent={agent.id} aria-current={selected || undefined} onClick={() => onSelect(agent.id)}>
                <span className="campus-avatar-wrap">
                    {agent.picture ? <img src={agent.picture} alt="" className="campus-avatar" /> : <span className="campus-avatar campus-avatar-empty" aria-hidden="true" />}
                    {agent.chief && <span className="chief-star-badge" aria-hidden="true">{CHIEF_STAR}</span>}
                </span>
                <span className="campus-row-name">
                    {agent.chief && <span className="chief-star-inline" role="img" aria-label={strings.chiefStar} title={strings.chiefStar}>{CHIEF_STAR}</span>}
                    {agent.name}
                </span>
                <span className={`campus-status campus-status-${agent.status}`}>{strings.look[agent.status]}</span>
            </button>
        </li>
    )
}

export function CampusList({ buildings, agents, strings, selectedId, handoffs, pending, newBoxLabel, boxMoreLabel, onSelect, onBuildingMenu, onNewBox }: Props) {
    const [query, setQuery] = useState('')
    const listRef = useRef<HTMLDivElement>(null)
    const q = query.trim()
    const { shown, urgent: urgentShown } = useMemo(() => hqFilterList(buildings, agents.values(), q), [buildings, agents, q])

    // Read out every hand-off of a new read, once: names are taken when it arrives, and a repeat of
    // the same words still changes the text (a trailing zero-width space) so it is read again.
    const [announcement, setAnnouncement] = useState('')
    const named = useRef({ agents, strings })
    named.current = { agents, strings }
    useEffect(() => {
        if (handoffs.length === 0) return
        const { agents: byId, strings: words } = named.current
        const nameOf = (agentId: string | null) => (agentId ? byId.get(agentId)?.name : undefined)
        const text = handoffs.map((handoff) => fill(words.handoff, { from: nameOf(handoff.fromAgentId) ?? handoff.fromName ?? words.someone, to: nameOf(handoff.toAgentId) ?? words.someone })).join('. ')
        setAnnouncement((before) => (before === text ? `${text}\u200b` : text))
    }, [handoffs])

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
        const rows = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('.campus-row') ?? [])]
        if (rows.length === 0) return
        event.preventDefault()
        const at = rows.indexOf(document.activeElement as HTMLButtonElement)
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))
        rows[next].focus()
    }

    return (
        <div className="campus-list" ref={listRef} onKeyDown={onKeyDown}>
            <div className="campus-list-top">
                <input type="search" className="campus-search" placeholder={strings.search} aria-label={strings.search} value={query} onChange={(event) => setQuery(event.target.value)} />
                <button type="button" className="campus-button campus-button-small" onClick={onNewBox}>
                    {newBoxLabel}
                </button>
            </div>
            <div className="campus-list-scroll">
                {(urgentShown.length > 0 || (pending > 0 && !q)) && (
                    <section aria-labelledby="campus-needs-you">
                        <h2 id="campus-needs-you" className="campus-heading campus-heading-urgent">
                            {strings.needsYou}
                        </h2>
                        {pending > 0 && !q && <p className="campus-pending">{fill(strings.pending, { n: pending })}</p>}
                        <ul>
                            {urgentShown.map((agent) => (
                                <Row key={`urgent-${agent.id}`} agent={agent} strings={strings} selected={agent.id === selectedId} onSelect={onSelect} />
                            ))}
                        </ul>
                    </section>
                )}
                {shown.map((building) => (
                    <section key={building.key} aria-labelledby={`campus-b-${building.key}`}>
                        <div className="campus-heading-row">
                            <h2 id={`campus-b-${building.key}`} className="campus-heading">
                                {building.label}
                            </h2>
                            {building.deptId && (
                                <button type="button" className="campus-menu-button" aria-label={fill(boxMoreLabel, { name: building.label })} onClick={() => building.deptId && onBuildingMenu(building.deptId)}>
                                    ⋯
                                </button>
                            )}
                        </div>
                        <ul>
                            {building.agents.map((agent) => (
                                <Row key={agent.id} agent={agent} strings={strings} selected={agent.id === selectedId} onSelect={onSelect} />
                            ))}
                        </ul>
                    </section>
                ))}
                {q && shown.length === 0 && urgentShown.length === 0 && <p className="campus-empty">{fill(strings.noMatch, { q: query.trim() })}</p>}
            </div>
            <p className="sr-only" aria-live="polite">
                {announcement}
            </p>
        </div>
    )
}

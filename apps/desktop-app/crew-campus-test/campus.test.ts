import { describe, expect, it } from 'vitest'

import { BUILDING_SEATS, campusFrom, seatAgents } from '../src/shared/crew-blocks/campus'
import type { StatusLook } from '../src/shared/crew-blocks/types'

const labels = { untitledBox: 'Untitled Box' }
const agent = (id: string, boxId: string, createdOrder: number, status: StatusLook = 'idle', templateId: string | null = null) => ({ id, name: id, boxId, createdOrder, status, templateId })
const box = (id: string, name: string | null, day: number) => ({ id, name, createdAt: `2026-01-${String(day).padStart(2, '0')}T00:00:00Z` })

describe('seatAgents', () => {
    it('puts the oldest agent alone in the top seat and four to a floor under it', () => {
        const { seats, overflow } = seatAgents([agent('c', 'b', 2), agent('a', 'b', 0), agent('b', 'b', 1), agent('d', 'b', 3), agent('e', 'b', 4), agent('f', 'b', 5)])
        expect(seats[0]).toEqual({ agentId: 'a', floor: 0, index: 0 })
        expect(seats.filter((s) => s.floor === 1).map((s) => s.agentId)).toEqual(['b', 'c', 'd', 'e'])
        expect(seats.filter((s) => s.floor === 2).map((s) => s.agentId)).toEqual(['f'])
        expect(overflow).toEqual([])
    })

    it('seats agents that need you, then errors, then working before the rest when full', () => {
        const many = Array.from({ length: 20 }, (_, i) => agent(`a${i}`, 'b', i))
        many[18].status = 'waiting'
        many[19].status = 'error'
        many[17].status = 'working'
        const { seats, overflow } = seatAgents(many)
        const seated = new Set(seats.map((s) => s.agentId))
        expect(seats).toHaveLength(BUILDING_SEATS)
        expect(['a0', 'a17', 'a18', 'a19'].every((id) => seated.has(id))).toBe(true)
        expect(overflow).toHaveLength(20 - BUILDING_SEATS)
        expect(overflow.some((id) => seated.has(id))).toBe(false)
    })
})

describe('campusFrom', () => {
    it('[CREW-CUBED] moves the coworker named Chief out of his Box to the top floor of Crew HQ', () => {
        const agents = [
            { id: 'c', name: 'Chief', boxId: 'f', createdOrder: 0, status: 'idle' as StatusLook },
            { id: 'a', name: 'Desk', boxId: 't', createdOrder: 1, status: 'idle' as StatusLook },
        ]
        const campus = campusFrom({ boxes: [box('f', 'Front Office', 1), box('t', 'Test', 2)], agents, chief: { agentId: 'c', status: 'idle' } }, labels)
        expect(campus.hq.chief?.agentId).toBe('c')
        expect(campus.hq.floors.at(-1)).toBe('chief')
        const frontOffice = campus.buildings.find((building) => building.key === 'f')
        expect(frontOffice?.seats).toEqual([])
        expect(frontOffice?.inHq).toEqual(['Chief'])
        expect(campus.buildings.find((building) => building.key === 't')?.seats.map((seat) => seat.agentId)).toEqual(['a'])
    })

    it('[CREW-CUBED] draws no second building for the Crew HQ Box while everyone in it sits in Crew HQ', () => {
        const chiefOnly = [{ id: 'c', name: 'Chief', boxId: 'h', createdOrder: 0, status: 'idle' as StatusLook }]
        const seat = { agentId: 'c', status: 'idle' as StatusLook }
        const campus = campusFrom({ boxes: [box('h', ' Crew HQ ', 1), box('t', 'Test', 2)], agents: chiefOnly, chief: seat }, labels)
        expect(campus.buildings.map((building) => building.key)).toEqual(['t'])
        expect(campus.hq.chief?.agentId).toBe('c')
    })

    it('[CREW-CUBED] seats the rest of the Crew HQ Box on the floor under Chief, with no second Crew HQ', () => {
        const seat = { agentId: 'c', status: 'idle' as StatusLook }
        const inHq = [
            { id: 'g', name: 'Test Assistant', boxId: 'h', createdOrder: 0, status: 'idle' as StatusLook },
            { id: 'c', name: 'Chief', boxId: 'h', createdOrder: 1, status: 'idle' as StatusLook },
        ]
        const campus = campusFrom({ boxes: [box('h', 'Crew HQ', 1), box('t', 'Sales', 2)], agents: inHq, chief: seat }, labels)
        expect(campus.buildings.map((building) => building.key)).toEqual(['t'])
        expect(campus.hq.chief?.agentId).toBe('c')
        expect(campus.hq.floors.slice(-2)).toEqual(['team', 'chief'])
        expect(campus.hq.team).toEqual([{ agentId: 'g', index: 0 }])
        expect(campus.hq.teamOverflow).toEqual([])
    })

    it('[CREW-CUBED] seats four on the Crew HQ team floor and lists the rest unseated', () => {
        const team = Array.from({ length: 6 }, (_, i) => ({ id: `t${i}`, name: `T${i}`, boxId: 'h', createdOrder: i + 1, status: 'idle' as StatusLook }))
        const campus = campusFrom({ boxes: [box('h', 'Crew HQ', 1)], agents: [{ id: 'c', name: 'Chief', boxId: 'h', createdOrder: 0, status: 'idle' as StatusLook }, ...team], chief: { agentId: 'c', status: 'idle' } }, labels)
        expect(campus.buildings).toEqual([])
        expect(campus.hq.team.map((s) => s.agentId)).toEqual(['t0', 't1', 't2', 't3'])
        expect(campus.hq.teamOverflow).toEqual(['t4', 't5'])
    })

    it('[CREW-CUBED] builds Crew HQ without a top floor when nobody sits there', () => {
        const campus = campusFrom({ boxes: [box('t', 'Test', 1)], agents: [], chief: null }, labels)
        expect(campus.hq.chief).toBeNull()
        expect(campus.hq.floors).not.toContain('chief')
    })

    const chief = { agentId: 'chief-of-staff', status: 'working' as StatusLook }

    it('places Boxes in creation order on ring cells and names them after their Box', () => {
        const campus = campusFrom({ boxes: [box('b2', 'Sales', 2), box('b1', null, 1)], agents: [], chief }, labels)
        expect(campus.buildings.map((b) => [b.boxId, b.label])).toEqual([
            ['b1', 'Untitled Box'],
            ['b2', 'Sales'],
        ])
        expect(campus.buildings.map((b) => [b.col, b.row])).toEqual([
            [-1, -1],
            [0, -1],
        ])
        expect(campus.ringCount).toBe(1)
    })

    it('uses a second ring past eight Boxes', () => {
        const boxes = Array.from({ length: 9 }, (_, i) => box(`b${i}`, `B${i}`, i + 1))
        expect(campusFrom({ boxes, agents: [], chief }, labels).ringCount).toBe(2)
    })

    it('counts waiting and error agents of a Box, seated or not', () => {
        const agents = [agent('a', 'b', 0, 'waiting'), agent('b', 'b', 1, 'error'), agent('c', 'b', 2, 'waiting')]
        expect(campusFrom({ boxes: [box('b', 'Sales', 1)], agents, chief }, labels).buildings[0].counts).toEqual({ waiting: 2, error: 1, working: 0, total: 3 })
    })

    it('draws Crew HQ without the four floor until one of the four is hired', () => {
        const campus = campusFrom({ boxes: [box('b', 'Sales', 1)], agents: [agent('a', 'b', 0)], chief }, labels, ['tpl-zee'])
        expect(campus.hq.floors).toEqual(['lobby', 'mail', 'lounge', 'chief'])
        expect(campus.hq.four).toEqual([])
    })

    it('seats a hired one of the four in HQ, not in its Box', () => {
        const agents = [agent('a', 'b', 0), agent('zee', 'b', 1, 'idle', 'tpl-zee')]
        const campus = campusFrom({ boxes: [box('b', 'Sales', 1)], agents, chief }, labels, ['tpl-zee'])
        expect(campus.hq.floors).toEqual(['lobby', 'mail', 'lounge', 'four', 'chief'])
        expect(campus.hq.four).toEqual([{ agentId: 'zee', index: 0 }])
        expect(campus.hq.fourLevel).toBe(3)
        expect(campus.buildings[0].seats.map((s) => s.agentId)).toEqual(['a'])
        expect(campus.buildings[0].inHq).toEqual(['zee'])
    })

    it('leaves out agents whose Box this member cannot see', () => {
        const campus = campusFrom({ boxes: [box('b', 'Sales', 1)], agents: [agent('a', 'hidden', 0)], chief }, labels)
        expect(campus.buildings[0].seats).toEqual([])
    })
})

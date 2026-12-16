import { SANTA_HAT_RED, SANTA_SUIT } from '@rerun/contracts'
import { act, render, renderHook } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { processColor } from 'react-native'

import { AgentBuddy } from '@/components/buddy/AgentBuddy'
import { ForemanOrb } from '@/components/orb/ForemanOrb'

import { FestiveProvider } from './festive'
import { useHolidayThemeChoice } from './holiday-theme'

// A phone on which the person switched the theme off on an earlier launch.
jest.mock('expo-secure-store', () => ({ getItem: jest.fn(() => 'off'), setItemAsync: jest.fn(async () => {}), deleteItemAsync: jest.fn(async () => {}) }))

const store = jest.requireMock<{ setItemAsync: jest.Mock; deleteItemAsync: jest.Mock }>('expo-secure-store')

// react-native-svg hands the native views its colours as numbers, signed or not depending on where
// they go: a colour is looked for as both.
function drawnColor(tree: string, color: string) {
    const value = processColor(color) as number
    return [value, value | 0].some(number => tree.includes(String(number)))
}

async function drawn(element: ReactElement, dressed?: boolean) {
    const screen = await render(dressed === undefined ? element : <FestiveProvider dressed={dressed}>{element}</FestiveProvider>)
    const tree = JSON.stringify(screen.toJSON())
    return {
        hat: tree.includes('-hat-red') || drawnColor(tree, SANTA_HAT_RED.flat),
        beard: tree.includes('-beard'),
        suit: drawnColor(tree, SANTA_SUIT.aura),
    }
}

describe('the holidays on the phone', () => {
    it('leaves every mascot as it is outside the season or once switched off', async () => {
        for (const dressed of [undefined, false]) {
            expect((await drawn(<AgentBuddy agentId="scout" size={64} animated={false} />, dressed)).hat).toBe(false)
            expect(await drawn(<ForemanOrb size={64} animated={false} />, dressed)).toEqual({ hat: false, beard: false, suit: false })
        }
    })

    // [CREW-CUBED] Seasonal themes (docs/crew-cubed/crew-hq.md, "Seasonal hats"): a coworker is drawn as its
    // cube picture and the Chief of Staff as Chief, never as Rerun's buddy or ball, so neither wears Rerun's
    // Santa dress; Crew HQ puts the season's painted hat on them instead. Rerun's buddy drawing, still used
    // to capture an SVG, keeps its hat.
    it('puts a Santa hat on the buddy drawing, large or small', async () => {
        const svgRef = { current: null }
        expect((await drawn(<AgentBuddy agentId="scout" size={64} animated={false} svgRef={svgRef} />, true)).hat).toBe(true)
        expect((await drawn(<AgentBuddy agentId="scout" size={20} animated={false} svgRef={svgRef} />, true)).hat).toBe(true)
    })

    it('leaves the cubes and Chief in their own look in the season', async () => {
        expect((await drawn(<AgentBuddy agentId="scout" size={64} animated={false} />, true)).hat).toBe(false)
        expect(await drawn(<ForemanOrb size={64} animated={false} />, true)).toEqual({ hat: false, beard: false, suit: false })
    })

    it('starts switched off on a phone that switched it off, from the very first render, and remembers a change', async () => {
        const seen: boolean[] = []
        const { result } = await renderHook(() => {
            const choice = useHolidayThemeChoice()
            seen.push(choice[0])
            return choice
        })
        expect(seen).not.toContain(true)

        await act(async () => result.current[1](true))
        expect(result.current[0]).toBe(true)
        expect(store.deleteItemAsync).toHaveBeenCalledWith('rerun.holiday-theme')

        await act(async () => result.current[1](false))
        expect(result.current[0]).toBe(false)
        expect(store.setItemAsync).toHaveBeenCalledWith('rerun.holiday-theme', 'off')
    })
})

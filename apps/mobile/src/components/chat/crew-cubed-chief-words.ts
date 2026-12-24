// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// In Chief's conversations, and those of Rerun's built-in one, what he says reads in our words.
import { chiefIdOf, chiefWords } from '@rerun/contracts'
import { createContext, use, useMemo } from 'react'

const AsWritten = (text: string) => text

export const ChiefWords = createContext(false)

export function isChiefChat(coworker: { id: string; kind: string; name: string; role: string }): boolean {
    return coworker.kind === 'foreman' || chiefIdOf([{ id: coworker.id, name: coworker.name, description: coworker.role }]) === coworker.id
}

export function useChiefWords(): (text: string) => string {
    return use(ChiefWords) ? chiefWords : AsWritten
}

export function useInChiefWords(text: string): string {
    const words = useChiefWords()
    return useMemo(() => words(text), [words, text])
}

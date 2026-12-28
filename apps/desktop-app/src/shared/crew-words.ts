// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Personal workspace is led by Butler (docs/crew-cubed/crew-home-plan.md), and there the desktop's own texts say
// Butler, Home Base and Home Crew. Every strings file hands its texts out through forLead(). The main process knows the
// lead of the open workspace (main/crew-cubed/lead-words.ts); a window asks it through its preload (`window.crewLead`).
import { packFor, type LeadKind } from '@rerun/contracts'

export const LEAD_KIND_CHANNEL = 'crew-cubed:lead-kind'

let source: (() => LeadKind) | null = null

// The main process, and tests: who to ask in place of the preload.
export function setLeadSource(next: (() => LeadKind) | null): void {
    source = next
}

export function openLead(): LeadKind {
    if (source) return source()
    try {
        return (globalThis as { crewLead?: { kind?: () => unknown } }).crewLead?.kind?.() === 'butler' ? 'butler' : 'chief'
    } catch {
        return 'chief'
    }
}

const home = new WeakMap<object, object>()

// The same object in a Work workspace; one copy in the words of a home, made once, in a Personal one.
export function forLead<T extends object>(texts: T): T {
    if (openLead() !== 'butler') return texts
    let pack = home.get(texts)
    if (!pack) home.set(texts, (pack = packFor(texts, 'butler')))
    return pack as T
}

const lives = new WeakMap<object, object>()

// Texts that follow the lead of the open workspace for as long as they are held: a window keeps its texts from the
// moment it opens, and stays open while the person moves between a Work and a Personal workspace. Every read, however
// deep, answers in the words of the workspace open then.
export function live<T extends object>(texts: T): T {
    let proxy = lives.get(texts)
    if (!proxy) {
        proxy = new Proxy(texts, {
            get(target, key, receiver) {
                const own = Reflect.get(target, key, receiver) as unknown
                if (own && typeof own === 'object') return live(own)
                return typeof own === 'string' ? (Reflect.get(forLead(target), key) as unknown) : own
            },
        })
        lives.set(texts, proxy)
    }
    return proxy as T
}

// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The player (docs/crew-cubed/crew-hq.md, "Glossary"): walks a plan's steps and tells a driver what to
// do. The driver is each app's animator; the player itself holds no timer. A move whose stretch is off
// screen is not played: the actor is placed at its end. The elevator carries one ride at a time.

import type { HqPose, HqProp } from './crew-cubed-hq-poses.js'
import type { HqBubble, HqPlan, HqPlanPart, HqPoint } from './crew-cubed-hq-scenes.js'

// Every promise resolves, also when the actor is stopped. `stop` cancels what runs for an actor and
// returns where it stands, or null when that is not a place on a floor (mid-ride). `rest` puts a Crew
// Member back at its desk in its status pose, props gone, and hides an extra.
export type HqDriver = {
    // `arc`: through the air, that many units high at the middle (a thrown ball); 0 along the floor.
    move(actor: string, from: HqPoint, to: HqPoint, ms: number, ride: boolean, arc?: number): Promise<void>
    pose(actor: string, pose: HqPose, ms: number, swings: number, bubble: HqBubble | null): Promise<void>
    // Shows a bubble for `ms` without changing the pose; it pops in and fades out on its own.
    emote(actor: string, bubble: HqBubble, ms: number): Promise<void>
    wait(actor: string, ms: number): Promise<void>
    place(actor: string, at: HqPoint): void
    prop(actor: string, where: 'hand' | 'back', prop: HqProp | null): void
    deskFolder(memberId: string): void
    // A still prop on that Crew Member's desk, or none; `rest` of that Crew Member takes it away.
    deskItem(memberId: string, prop: HqProp | null): void
    // Swings a hanging piece of the set (`floor:kind`) for `ms`; it runs beside the actor's next steps.
    jolt(actor: string, fixture: string, ms: number, swings: number): void
    onScreen(from: HqPoint, to: HqPoint): boolean
    stop(actor: string): HqPoint | null
    rest(actor: string): void
}

export const HQ_WALK_BACK_MS = 4_000
// Where an actor is placed while it is through a door: far above the building, never on screen.
export const HQ_OUT_OF_SIGHT = -100_000

type Cue = { promise: Promise<void>; resolve(): void }
type Run = { plan: HqPlan; cancelled: boolean; snapped: boolean; finished: boolean; left: number; cues: Map<string, Cue> }

export type HqRoute = (from: HqPoint, to: HqPoint) => { to: HqPoint; ms: number; ride: boolean }[]

export class HqPlayer {
    private runs = new Map<string, Run>()
    private car: Promise<void> = Promise.resolve()
    skipped = 0

    constructor(
        private driver: HqDriver,
        private route: HqRoute,
        private onDone: (planId: string) => void,
    ) {}

    get playing(): string[] {
        return [...this.runs.keys()]
    }

    play(plan: HqPlan): void {
        const run: Run = { plan, cancelled: false, snapped: false, finished: false, left: plan.parts.length, cues: new Map() }
        this.runs.set(plan.id, run)
        for (const part of plan.parts) void this.part(run, part).catch(() => this.snap(run))
    }

    // Ends a plan. With `walkBack` each Crew Member walks home (placed there after HQ_WALK_BACK_MS at
    // most); without, everyone is placed at once.
    cancel(id: string, walkBack: boolean): void {
        const run = this.runs.get(id)
        if (!run) return
        if (run.cancelled) {
            if (!walkBack && !run.snapped) this.snap(run)
            return
        }
        run.cancelled = true
        for (const cue of run.cues.values()) cue.resolve()
        if (!walkBack) return this.snap(run)
        void Promise.all(run.plan.parts.map((part) => this.walkBack(run, part))).then(() => this.finish(run))
    }

    cancelAll(): void {
        for (const id of [...this.runs.keys()]) this.cancel(id, false)
    }

    private snap(run: Run): void {
        if (run.finished) return
        run.cancelled = true
        run.snapped = true
        for (const cue of run.cues.values()) cue.resolve()
        for (const part of run.plan.parts) {
            this.driver.stop(part.actor)
            this.driver.rest(part.actor)
        }
        this.finish(run)
    }

    private finish(run: Run): void {
        if (run.finished) return
        run.finished = true
        this.runs.delete(run.plan.id)
        this.onDone(run.plan.id)
    }

    private cue(run: Run, name: string): Cue {
        let cue = run.cues.get(name)
        if (!cue) {
            let resolve = () => {}
            const promise = new Promise<void>((done) => (resolve = done))
            cue = { promise, resolve }
            run.cues.set(name, cue)
        }
        return cue
    }

    private async go(run: Run, actor: string, from: HqPoint, to: HqPoint, ms: number, ride: boolean, arc = 0): Promise<void> {
        const visible = this.driver.onScreen(from, to)
        if (!ride) {
            if (visible) return this.driver.move(actor, from, to, ms, false, arc)
            this.skipped++
            return this.driver.place(actor, to)
        }
        const turn = this.car.then(async () => {
            if (run.snapped) return
            if (visible) return this.driver.move(actor, from, to, ms, true)
            this.skipped++
            this.driver.place(actor, to)
        })
        this.car = turn
        return turn
    }

    private async part(run: Run, part: HqPlanPart): Promise<void> {
        const { actor } = part
        let at = part.home
        for (const step of part.steps) {
            if (run.cancelled) return
            switch (step.kind) {
                case 'move':
                    await this.go(run, actor, at, step.to, step.ms, step.ride, step.arc)
                    at = step.to
                    break
                case 'appear':
                    this.driver.place(actor, step.at)
                    at = step.at
                    break
                case 'pose':
                    await this.driver.pose(actor, step.pose, step.ms, step.swings, step.bubble)
                    break
                case 'emote':
                    await this.driver.emote(actor, step.bubble, step.ms)
                    break
                case 'wait':
                    await this.driver.wait(actor, step.ms)
                    break
                case 'prop':
                    this.driver.prop(step.actor, step.where, step.prop)
                    break
                case 'inside':
                    this.driver.place(actor, { ...at, y: HQ_OUT_OF_SIGHT })
                    await this.driver.wait(actor, step.ms)
                    this.driver.place(actor, at)
                    break
                case 'vanish':
                    this.driver.rest(actor)
                    break
                case 'desk-folder':
                    this.driver.deskFolder(step.memberId)
                    break
                case 'desk-item':
                    this.driver.deskItem(step.memberId, step.prop)
                    break
                case 'jolt':
                    this.driver.jolt(actor, step.fixture, step.ms, step.swings)
                    break
                case 'signal':
                    this.cue(run, step.cue).resolve()
                    break
                case 'await':
                    await this.cue(run, step.cue).promise
                    break
            }
        }
        if (run.cancelled) return
        this.driver.rest(actor)
        run.left -= 1
        if (run.left === 0) this.finish(run)
    }

    private async walkBack(run: Run, part: HqPlanPart): Promise<void> {
        const here = this.driver.stop(part.actor)
        if (part.extra || !here) return this.driver.rest(part.actor)
        this.driver.prop(part.actor, 'hand', null)
        this.driver.prop(part.actor, 'back', null)
        let over = false
        const walk = async () => {
            let at = here
            for (const move of this.route(here, part.home)) {
                if (run.snapped || over) return
                await this.go(run, part.actor, at, move.to, move.ms, move.ride)
                at = move.to
            }
        }
        await Promise.race([walk(), this.driver.wait(`${part.actor}:back`, HQ_WALK_BACK_MS)])
        over = true
        if (run.snapped) return
        this.driver.stop(part.actor)
        this.driver.stop(`${part.actor}:back`)
        this.driver.rest(part.actor)
    }
}

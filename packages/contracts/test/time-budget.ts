// How long one call takes, to hold a parser to a linear budget on its slowest input.
export function elapsedMs(run: () => unknown): number {
    const started = performance.now()
    run()
    return performance.now() - started
}

// The same, once the function has run on a few thousand short inputs: V8 optimises it then, and a
// parser can be linear cold and go back over the text once optimised.
export function elapsedWarmMs(run: () => unknown, warm: () => unknown): number {
    for (let i = 0; i < 2000; i++) warm()
    return elapsedMs(run)
}

// A worst case of 100,000 characters read in one pass takes a few milliseconds: past this, the parser
// goes back over the text at each position.
export const LINEAR_BUDGET_MS = 250

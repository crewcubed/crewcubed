// Rewrites skills/crew-cubed-trades.md from trades.json. Run with `pnpm chief:trades` (Node 22.18 or later
// reads the TypeScript file directly). The test fails when the file and this output differ.
import { writeFileSync } from 'node:fs'

const { renderTradesSkill } = await import('./trades.ts')
writeFileSync(new URL('./skills/crew-cubed-trades.md', import.meta.url), renderTradesSkill())

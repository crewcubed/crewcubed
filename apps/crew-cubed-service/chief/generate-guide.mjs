// Rewrites app-guide.generated.ts from skills/crew-cubed-app-guide.md, so the service ships the guide without
// reading a file at run time. Run with `pnpm chief:guide`. The test fails when the two differ, and when the
// guide changed without a new version in guide-versions.json (docs/crew-cubed/app-guide.md, decision 6).
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const markdown = readFileSync(new URL('./skills/crew-cubed-app-guide.md', import.meta.url), 'utf8')
const versionsUrl = new URL('./guide-versions.json', import.meta.url)
const versions = JSON.parse(readFileSync(versionsUrl, 'utf8'))
const sha256 = createHash('sha256').update(markdown).digest('hex')
const latest = Math.max(0, ...Object.keys(versions).map(Number))
if (versions[latest] !== sha256) {
    versions[latest + 1] = sha256
    writeFileSync(versionsUrl, `${JSON.stringify(versions, null, 4)}\n`)
}
writeFileSync(new URL('./app-guide.generated.ts', import.meta.url), `// Written by chief/generate-guide.mjs from skills/crew-cubed-app-guide.md. Do not edit.\nexport const APP_GUIDE_MARKDOWN = ${JSON.stringify(markdown)}\n`)

// [CREW-CUBED] Chief's rules block, for the hourly reconcile of every live Chief (lib/chief-rules.ts): its text
// ships in the service, and a new block gets its version's hash in rules-versions.json.
const soul = readFileSync(new URL('./soul.md', import.meta.url), 'utf8')
const block = soul.match(/<!-- crew-cubed:rules v(\d+) -->[\s\S]*?<!-- \/crew-cubed:rules -->/)
if (!block) throw new Error('soul.md has no rules block')
const rulesUrl = new URL('./rules-versions.json', import.meta.url)
const rules = JSON.parse(readFileSync(rulesUrl, 'utf8'))
const blockSha = createHash('sha256').update(block[0]).digest('hex')
if (rules[block[1]] !== blockSha) {
    if (rules[block[1]]) throw new Error(`rules v${block[1]} changed after it shipped: raise the version in soul.md`)
    rules[block[1]] = blockSha
    writeFileSync(rulesUrl, `${JSON.stringify(rules, null, 4)}\n`)
}
writeFileSync(new URL('./rules-block.generated.ts', import.meta.url), `// Written by chief/generate-guide.mjs from soul.md. Do not edit.\nexport const RULES_VERSION = ${Number(block[1])}\nexport const RULES_BLOCK_TEXT = ${JSON.stringify(block[0])}\n`)

// [CREW-CUBED] Butler's rules block, written from Chief's and butler-parts.md (chief/butler.mjs). Its version rises by itself
// whenever its text changes, which every new version of Chief's rules does.
const { butlerBody, butlerBlock, butlerGuide } = await import('./butler.mjs')
const body = butlerBody(block[0], readFileSync(new URL('./butler-parts.md', import.meta.url), 'utf8'))
const butlerUrl = new URL('./butler-rules-versions.json', import.meta.url)
const butlerRules = JSON.parse(readFileSync(butlerUrl, 'utf8'))
const sha = text => createHash('sha256').update(text).digest('hex')
const newest = Math.max(0, ...Object.keys(butlerRules).map(Number))
const butlerVersion = newest > 0 && butlerRules[newest] === sha(butlerBlock(body, newest)) ? newest : newest + 1
if (butlerVersion !== newest) {
    butlerRules[butlerVersion] = sha(butlerBlock(body, butlerVersion))
    writeFileSync(butlerUrl, `${JSON.stringify(butlerRules, null, 4)}\n`)
}
writeFileSync(new URL('./butler-rules.generated.ts', import.meta.url), `// Written by chief/generate-guide.mjs from soul.md and butler-parts.md. Do not edit.\nexport const BUTLER_RULES_VERSION = ${butlerVersion}\nexport const BUTLER_RULES_BLOCK_TEXT = ${JSON.stringify(butlerBlock(body, butlerVersion))}\n`)

// [CREW-CUBED] Butler's App Guide, written from the same guide. Its own version, so a change here rewrites no Work workspace's guide.
const homeGuide = butlerGuide(markdown)
const homeGuideUrl = new URL('./butler-guide-versions.json', import.meta.url)
const homeGuides = JSON.parse(readFileSync(homeGuideUrl, 'utf8'))
const newestGuide = Math.max(0, ...Object.keys(homeGuides).map(Number))
const homeGuideVersion = homeGuides[newestGuide] === sha(homeGuide) ? newestGuide : newestGuide + 1
if (homeGuideVersion !== newestGuide) {
    homeGuides[homeGuideVersion] = sha(homeGuide)
    writeFileSync(homeGuideUrl, `${JSON.stringify(homeGuides, null, 4)}\n`)
}
writeFileSync(new URL('./butler-guide.generated.ts', import.meta.url), `// Written by chief/generate-guide.mjs from skills/crew-cubed-app-guide.md. Do not edit.\nexport const BUTLER_GUIDE_VERSION = ${homeGuideVersion}\nexport const BUTLER_GUIDE_MARKDOWN = ${JSON.stringify(homeGuide)}\n`)

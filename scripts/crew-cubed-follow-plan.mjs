#!/usr/bin/env node
// What the hourly job does next (.github/workflows/crew-cubed-follow-rerun.yml), printed as `action=` and `version=`.
//
// A Crew Cubed release may be numbered ahead of Rerun's desktop version (0.19.6 carried Rerun's 0.19.0), so the
// release's own number says nothing about what it holds. apps/desktop-app/package.json keeps Rerun's version: the
// one a tag carries is compared, never the tag's name.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const DESKTOP_PACKAGE = 'apps/desktop-app/package.json'
const RELEASE_TAG = /^desktop-v(\d+\.\d+\.\d+)$/

export function compareVersions(a, b) {
    const [left, right] = [a, b].map(version => version.split('.').map(Number))
    return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

const atLeast = (version, wanted) => version !== null && compareVersions(version, wanted) >= 0

function afterNewest(theirs, newest) {
    if (!newest || compareVersions(theirs, newest) > 0) return theirs
    const [major, minor, patch] = newest.split('.').map(Number)
    return `${major}.${minor}.${patch + 1}`
}

// `released` and `tagged`: Crew Cubed's highest published release and highest tag, each with the Rerun version it
// carries, or null. `building`: whether the release of that tag is still queued or running.
export function planFollow({ theirs, released, tagged, building }) {
    if (released && atLeast(released.carries, theirs)) return { action: 'none', version: released.version, why: `release ${released.version} already carries it` }
    const waiting = tagged && (!released || compareVersions(tagged.version, released.version) > 0) && atLeast(tagged.carries, theirs)
    if (waiting && building) return { action: 'none', version: tagged.version, why: `desktop-v${tagged.version} is still being released` }
    if (waiting) return { action: 'release', version: tagged.version, why: `desktop-v${tagged.version} is tagged but not released` }
    return { action: 'sync', version: afterNewest(theirs, tagged?.version ?? released?.version ?? null), why: 'no release carries it' }
}

const run = (command, ...args) => execFileSync(command, args, { encoding: 'utf8' }).trim()

function versionAt(ref) {
    try {
        return JSON.parse(run('git', 'show', `${ref}:${DESKTOP_PACKAGE}`)).version
    } catch {
        return null
    }
}

function highest(tags) {
    const versions = tags.flatMap(tag => RELEASE_TAG.exec(tag)?.[1] ?? []).sort(compareVersions)
    const version = versions.at(-1)
    return version ? { version, carries: versionAt(`refs/tags/desktop-v${version}`) } : null
}

function main() {
    const repository = process.env.GITHUB_REPOSITORY
    const theirs = versionAt('upstream/master')
    if (!theirs) throw new Error("Rerun's desktop version could not be read")
    const tagged = highest(run('git', 'tag', '--list', 'desktop-v*').split('\n'))
    // Read before the published releases: a build that finishes in between then shows as released.
    const runs = tagged ? JSON.parse(run('gh', 'run', 'list', '--repo', repository, '--workflow', 'crew-cubed-desktop-release.yml', '--branch', `desktop-v${tagged.version}`, '--limit', '20', '--json', 'status')) : []
    const releases = JSON.parse(run('gh', 'release', 'list', '--repo', repository, '--exclude-drafts', '--limit', '100', '--json', 'tagName'))
    const plan = planFollow({ theirs, tagged, released: highest(releases.map(release => release.tagName)), building: runs.some(({ status }) => status !== 'completed') })
    console.error(`Rerun desktop ${theirs}: ${plan.why}. Next: ${plan.action} ${plan.version}.`)
    console.log(`action=${plan.action}\nversion=${plan.version}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()

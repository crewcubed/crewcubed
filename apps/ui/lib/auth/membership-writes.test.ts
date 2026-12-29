import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '../../../..')
const SOURCES = ['apps/ui', 'cloud/apps', 'cloud/packages']
const SKIPPED = new Set(['node_modules', '.next', '.turbo', 'dist', 'build', 'coverage'])

// How many upserts of a member each file may keep that write over the role already there, each with its
// reason. The list only shrinks: a new write of a role says so with `.update`, never through an upsert.
const ROLE_OVERWRITES = new Map([
    // Rerun's back office makes an account owner, only once it read that the account is not a member.
    ['apps/ui/ee/services/organization-admin.service.ts', 1],
])

const MEMBER_UPSERT = /\.from\(\s*['"](organization_members|workspace_members)['"]\s*\)\s*\.upsert\b/g

function sourceFiles(dir: string): string[] {
    if (!existsSync(dir)) return []
    return readdirSync(dir).flatMap(name => {
        if (SKIPPED.has(name)) return []
        const path = join(dir, name)
        if (statSync(path).isDirectory()) return sourceFiles(path)
        return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
    })
}

// The arguments of the call that opens at `from`, up to its closing parenthesis.
function callArguments(source: string, from: number): string {
    const open = source.indexOf('(', from)
    let depth = 0
    for (let at = open; at < source.length; at++) {
        if (source[at] === '(') depth++
        else if (source[at] === ')' && --depth === 0) return source.slice(open, at + 1)
    }
    return source.slice(open)
}

function memberUpserts(): { file: string; overwrites: boolean }[] {
    return SOURCES.flatMap(dir => sourceFiles(join(ROOT, dir))).flatMap(path => {
        const source = readFileSync(path, 'utf8')
        return [...source.matchAll(MEMBER_UPSERT)].map(match => ({
            file: relative(ROOT, path),
            overwrites: !/ignoreDuplicates:\s*true/.test(callArguments(source, match.index + match[0].length - 'upsert'.length)),
        }))
    })
}

describe('writes of a membership', () => {
    const upserts = memberUpserts()

    it('finds the upserts it is meant to watch', () => {
        expect(upserts.length).toBeGreaterThan(0)
    })

    const overwritesPerFile = new Map<string, number>()
    for (const { file, overwrites } of upserts) if (overwrites) overwritesPerFile.set(file, (overwritesPerFile.get(file) ?? 0) + 1)

    it('never write over the role of someone already a member', () => {
        const offenders = [...overwritesPerFile].filter(([file, count]) => count > (ROLE_OVERWRITES.get(file) ?? 0)).map(([file]) => file)
        expect(offenders).toEqual([])
    })

    it('lists no exception that is not one anymore', () => {
        const stale = [...ROLE_OVERWRITES].filter(([file, allowed]) => (overwritesPerFile.get(file) ?? 0) < allowed).map(([file]) => file)
        expect(stale).toEqual([])
    })
})

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Next caps the body of every request its proxy sees at 10 MB (proxyClientMaxBodySize). The routes the
// matcher of proxy.ts leaves out get no cap at all: they read their body through a capped reader, never
// whole. Walks every route outside the matcher, and what it reaches through the app's own imports.

const APP_ROOT = resolve(__dirname, '../..')
const REPO_ROOT = resolve(APP_ROOT, '../..')
const CLOUD_SOURCE = join(REPO_ROOT, 'cloud/packages/cloud/src')
// A request read whole, through a copy or not, or its stream read by hand: `req.json()`,
// `incomingRequest.clone().text()`, `request.body.getReader()`, `for await (const chunk of req.body)`.
const RAW_READ = /\b\w*req(?:uest)?\w*\s*\.\s*(?:clone\s*\(\s*\)\s*\.\s*)?(?:(?:json|text|arrayBuffer|formData|blob|bytes)\s*\(\s*\)|body\s*\.\s*getReader\b)|\bof\s+\w*req(?:uest)?\w*\s*\.\s*body\b/i
const MAX_DEPTH = 6

// A shared reader called by name from a module the walk cannot follow (a package's barrel).
const SHARED_READERS: Record<string, string> = {
    proxyAffiliateApi: join(REPO_ROOT, 'packages/contracts/src/affiliate.ts'),
}

function proxyMatcher(): RegExp {
    const source = readFileSync(join(APP_ROOT, 'proxy.ts'), 'utf8')
    const literal = /matcher:\s*\[[\s\S]*?'(\/\(\(\?![^']*)'/.exec(source)?.[1]
    if (!literal) throw new Error('The first line of the matcher of proxy.ts was not found')
    return new RegExp(`^${literal.replace(/\\\\/g, '\\')}$`)
}

function routeFiles(dir: string): string[] {
    return readdirSync(dir).flatMap(name => {
        const path = join(dir, name)
        if (name === 'node_modules') return []
        if (statSync(path).isDirectory()) return routeFiles(path)
        return name === 'route.ts' ? [path] : []
    })
}

function urlOf(routeFile: string): string {
    const segments = relative(join(APP_ROOT, 'app'), dirname(routeFile))
        .split('/')
        .filter(segment => segment && !/^\(.*\)$/.test(segment) && !segment.startsWith('@'))
        .map(segment => segment.replace(/^\[+(?:\.\.\.)?(\w+)\]+$/, '$1'))
    return `/${segments.join('/')}`
}

function resolveFile(base: string): string | null {
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
    return null
}

function importsOf(file: string, source: string): string[] {
    const found: string[] = []
    for (const [, spec] of source.matchAll(/from\s+'([^']+)'/g)) {
        if (spec.startsWith('@/')) found.push(join(APP_ROOT, spec.slice(2)))
        else if (spec.startsWith('.')) found.push(resolve(dirname(file), spec))
        else if (spec.startsWith('@rerun/cloud/')) {
            const domain = spec.slice('@rerun/cloud/'.length)
            found.push(join(APP_ROOT, 'cloud-oss', domain))
            if (existsSync(CLOUD_SOURCE)) found.push(join(CLOUD_SOURCE, domain))
        }
    }
    for (const [name, reader] of Object.entries(SHARED_READERS)) if (source.includes(name)) found.push(reader)
    return found.flatMap(path => resolveFile(path) ?? [])
}

function rawReadsReachedFrom(routeFile: string): string[] {
    const seen = new Set<string>()
    const offenders: string[] = []
    const visit = (file: string, depth: number) => {
        if (seen.has(file) || file.endsWith('.test.ts')) return
        seen.add(file)
        const source = readFileSync(file, 'utf8')
        if (RAW_READ.test(source)) offenders.push(relative(REPO_ROOT, file))
        if (depth < MAX_DEPTH) for (const next of importsOf(file, source)) visit(next, depth + 1)
    }
    visit(routeFile, 0)
    return offenders
}

describe('routes outside the proxy matcher', () => {
    const matcher = proxyMatcher()
    const outside = routeFiles(join(APP_ROOT, 'app')).filter(file => !matcher.test(urlOf(file)))

    it('finds the routes the matcher leaves out', () => {
        const urls = outside.map(urlOf)
        expect(urls).toContain('/api/public/job-reading')
        expect(urls).toContain('/api/llm/chat/completions')
        expect(urls.some(url => url.startsWith('/api/v1/'))).toBe(true)
        expect(urls).not.toContain('/api/chat')
    })

    it('read their body through a capped reader, never whole', () => {
        const offenders = [...new Set(outside.flatMap(rawReadsReachedFrom))].sort()
        expect(offenders).toEqual([])
    })
})

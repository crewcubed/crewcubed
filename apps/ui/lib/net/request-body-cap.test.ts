import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP_ROOT = resolve(__dirname, '../..')
const CLOUD_SOURCE = resolve(APP_ROOT, '../../cloud/packages/cloud/src')
const CONTRACTS_ENTRY = resolve(APP_ROOT, '../../packages/contracts/src/index.ts')

// The paths proxy.ts leaves out of its matcher: Next only caps a body at 10 MB for the requests the
// proxy sees, so a route under one of these reads whatever size the caller sends.
function unproxiedPrefixes(): string[] {
    const proxy = readFileSync(join(APP_ROOT, 'proxy.ts'), 'utf8')
    const first = proxy.match(/'\/\(\(\?!(.+?)\)\.\*\)'/)
    if (!first) throw new Error('proxy.ts: the matcher with the excluded paths was not found')
    return first[1]
        .split('|.*')[0]
        .split('|')
        .map(part => part.replace(/\\\\\./g, '.'))
        .filter(part => /^[\w./-]+$/.test(part) && !part.startsWith('_next') && part !== 'favicon.ico')
}

function walk(dir: string, found: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) walk(path, found)
        else if (/^route\.tsx?$/.test(name)) found.push(path)
    }
    return found
}

const urlOf = (routeFile: string) =>
    relative(join(APP_ROOT, 'app'), dirname(routeFile))
        .split('/')
        .filter(segment => !/^\(.*\)$/.test(segment))
        .join('/')

const TAKES_A_BODY = /export\s+(?:async\s+function|const|function)\s+(?:POST|PUT|PATCH|DELETE)\b|export\s*\{[^}]*\b(?:POST|PUT|PATCH|DELETE)\b/

function resolveImport(specifier: string, from: string): string | null {
    let base: string
    if (specifier === '@rerun/contracts') return CONTRACTS_ENTRY
    if (specifier.startsWith('@/')) base = join(APP_ROOT, specifier.slice(2))
    else if (specifier.startsWith('@rerun/cloud/')) {
        const domain = specifier.slice('@rerun/cloud/'.length)
        base = existsSync(CLOUD_SOURCE) ? join(CLOUD_SOURCE, domain) : join(APP_ROOT, 'cloud-oss', domain)
    } else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier.replace(/\.js$/, ''))
    else return null
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
        if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
    }
    return null
}

const IMPORT = /(?:from\s+|import\s*\(\s*)'([^']+)'/g
const RAW_BODY_READ = /\b(?:_?req|request|r|input\.req)(?:\.clone\(\))?\.(?:json|text|arrayBuffer|formData|blob)\(\)/

function reachedFiles(entries: string[]): Set<string> {
    const seen = new Set<string>()
    const queue = [...entries]
    while (queue.length) {
        const file = queue.pop()!
        if (seen.has(file) || file.endsWith('.test.ts')) continue
        seen.add(file)
        for (const [, specifier] of readFileSync(file, 'utf8').matchAll(IMPORT)) {
            const target = resolveImport(specifier, file)
            if (target) queue.push(target)
        }
    }
    return seen
}

// Files reached from those routes that read a Request whole on purpose. Frozen: it can only shrink.
const READS_WHOLE: Record<string, string> = {}

describe('routes outside the proxy', () => {
    const prefixes = unproxiedPrefixes()
    const routes = walk(join(APP_ROOT, 'app')).filter(file => prefixes.some(prefix => urlOf(file).startsWith(prefix)) && TAKES_A_BODY.test(readFileSync(file, 'utf8')))

    it('finds the excluded paths and the routes under them', () => {
        expect(prefixes).toEqual(expect.arrayContaining(['api/v1/', 'api/llm/', 'api/public/', 'api/files']))
        expect(routes.map(urlOf)).toEqual(expect.arrayContaining(['api/v1/auth/email/code', 'api/llm/chat/completions', 'api/public/job-reading']))
    })

    it('read a body only up to a cap (readTextCapped, readCapped of @rerun/contracts)', () => {
        const offenders = [...reachedFiles(routes)]
            .filter(file => RAW_BODY_READ.test(readFileSync(file, 'utf8')))
            .map(file => relative(resolve(APP_ROOT, '../..'), file))
            .filter(file => !(file in READS_WHOLE))
            .sort()
        expect(offenders).toEqual([])
    })
})

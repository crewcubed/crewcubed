import { describe, expect, it } from 'vitest'
import { invalidDir, invalidName } from './path-guards'

describe('invalidName', () => {
    it('accepts a plain file name', () => {
        expect(invalidName('report.pdf')).toBe(false)
        expect(invalidName('.env')).toBe(false)
    })

    it('refuses an empty name, a separator and the parent directory', () => {
        expect(invalidName('')).toBe(true)
        expect(invalidName('a/b')).toBe(true)
        expect(invalidName('a\\b')).toBe(true)
        expect(invalidName('..')).toBe(true)
    })

    it('measures the 255 limit in utf-8 bytes, not characters', () => {
        expect(invalidName('a'.repeat(255))).toBe(false)
        expect(invalidName('a'.repeat(256))).toBe(true)
        expect(invalidName('é'.repeat(128))).toBe(true)
    })
})

describe('invalidDir', () => {
    it('accepts the root and nested relative directories', () => {
        expect(invalidDir('')).toBe(false)
        expect(invalidDir('docs')).toBe(false)
        expect(invalidDir('docs/2026/..hidden')).toBe(false)
    })

    it('refuses an absolute directory', () => {
        expect(invalidDir('/etc')).toBe(true)
    })

    it('refuses a parent segment anywhere in the path', () => {
        expect(invalidDir('..')).toBe(true)
        expect(invalidDir('../etc')).toBe(true)
        expect(invalidDir('a/../b')).toBe(true)
    })

    it('refuses a parent segment written with backslashes', () => {
        expect(invalidDir('..\\etc')).toBe(true)
        expect(invalidDir('a\\..\\b')).toBe(true)
        expect(invalidDir('a/..\\b')).toBe(true)
    })
})

// RER-1778: the storage server decodes percent-escapes before it resolves the path, so a guard that
// reads the plaintext form alone lets an encoded parent segment through. Both guards must decode
// first, including a double-encoded escape, and keep accepting an innocent percent sign.
describe('encoded traversal', () => {
    const encoded = ['%2e%2e', '%2E%2E', '..%2f..', '%2e%2e%2f', '%252e%252e', '%2e%2e%5c', 'a%2f%2e%2e%2fb']

    it('refuses an encoded parent segment in a directory', () => {
        for (const dir of encoded) expect(invalidDir(dir)).toBe(true)
        expect(invalidDir('%2fetc')).toBe(true)
    })

    it('refuses an encoded separator or parent segment in a name', () => {
        expect(invalidName('%2e%2e')).toBe(true)
        expect(invalidName('a%2fb')).toBe(true)
        expect(invalidName('a%5cb')).toBe(true)
        expect(invalidName('%252e%252e')).toBe(true)
    })

    it('keeps decoding the other escapes past a malformed one', () => {
        expect(invalidDir('%zz/%2e%2e/%2e%2e')).toBe(true)
        expect(invalidName('%zz%2e%2e')).toBe(false)
        expect(invalidName('%2e%2e%zz')).toBe(false)
        expect(invalidName('%zz%2fb')).toBe(true)
    })

    // The URL parser of `fetch` drops tabs and newlines and trims the end of the URL, so these read
    // as a parent segment once they reach storage.
    it('refuses a parent segment the URL parser would rebuild', () => {
        expect(invalidDir('.\t./etc')).toBe(true)
        expect(invalidDir('a/..\n')).toBe(true)
        expect(invalidDir('a/.. ')).toBe(true)
        expect(invalidName('.\t.')).toBe(true)
        expect(invalidName('.. ')).toBe(true)
        expect(invalidName('%2e%2e%20')).toBe(true)
    })

    it('refuses the current directory as a name', () => {
        expect(invalidName('.')).toBe(true)
        expect(invalidName('%2e')).toBe(true)
    })

    it('keeps accepting a literal percent sign that is not an escape', () => {
        expect(invalidName('100% done.txt')).toBe(false)
        expect(invalidDir('reports/100% done')).toBe(false)
    })
})

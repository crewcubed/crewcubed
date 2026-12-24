// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
declare const __dirname: string

type NodeFs = { readFileSync(path: string, encoding: 'utf8'): string }
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readFileSync } = require('node:fs') as NodeFs
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { join } = require('node:path') as { join(...parts: string[]): string }

// A sign-in host drawn before the scroll view of a native form sheet leaves the sheet blank once the sign-in
// closes (crew-cubed-web-connect.tsx, WebConnectHost). A sync with Rerun can move these lines, hence the check.
describe('the sign-in host inside a native sheet', () => {
    it.each([
        ['connect.tsx', '<ConnectSheet '],
        ['entry.tsx', '</ScrollView>'],
    ])('comes after the content of %s', (file, content) => {
        const source = readFileSync(join(__dirname, '../app/connectors', file), 'utf8')
        expect(source.split('<WebConnectHost />')).toHaveLength(2)
        expect(source.lastIndexOf(content)).toBeGreaterThan(-1)
        expect(source.indexOf('<WebConnectHost />')).toBeGreaterThan(source.lastIndexOf(content))
    })
})

export {}

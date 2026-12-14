// [CREW-CUBED] The script added to the hosted app's pages is built as a string: one slip (a regex
// whose slashes the template literal eats) breaks every addition at once, with no error at build time.
import { describe, expect, it } from 'vitest'
import { hostedPageScript } from '../src/main/crew-cubed/hosted-page-script'

describe('hosted page script', () => {
    it('parses as JavaScript', () => {
        expect(() => new Function(hostedPageScript())).not.toThrow()
    })
})

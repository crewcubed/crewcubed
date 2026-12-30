// [CREW-CUBED] Where a page of Crew Collab may go on the phone.
import { createCollabMoves, savedName } from '@/collab/links'

const ORIGIN = 'https://collab.example'
const STORAGE = 'https://storage.example/bucket/abc?X-Signature=1'

describe('a page of Collab', () => {
    it('stays on its own pages, and its links out leave the app', () => {
        const move = createCollabMoves(ORIGIN)
        expect(move(`${ORIGIN}/rooms/1`)).toEqual({ stay: true })
        expect(move('about:blank')).toEqual({ stay: true })
        expect(move('https://news.example/a')).toEqual({ stay: false, open: 'https://news.example/a' })
        expect(move('mailto:a@b.test')).toEqual({ stay: false, open: 'mailto:a@b.test' })
        for (const bad of ['javascript:alert(1)', 'file:///etc/hosts', 'intent://x#Intent;end', 'crewcubed://chat/1', 'data:text/html,x']) expect(move(bad)).toEqual({ stay: false })
    })

    it('saves the one address that follows a file, and only soon after it', () => {
        let now = 0
        const move = createCollabMoves(ORIGIN, () => now)
        expect(move(`${ORIGIN}/api/files/1?save`)).toEqual({ stay: true })
        expect(move(STORAGE)).toEqual({ stay: false, save: STORAGE })
        expect(move(STORAGE)).toEqual({ stay: false, open: STORAGE })
        move(`${ORIGIN}/api/files/1`)
        now = 21_000
        expect(move(STORAGE)).toEqual({ stay: false, open: STORAGE })
        move(`${ORIGIN}/api/files/1`)
        move(`${ORIGIN}/rooms/1`)
        expect(move('https://news.example/a')).toEqual({ stay: false, open: 'https://news.example/a' })
    })

    it('names a file as its storage does, and never as a path', () => {
        expect(savedName(`https://s.example/x/abc?response-content-disposition=${encodeURIComponent("attachment; filename*=UTF-8''Plan%20%C3%A9.pdf")}`)).toBe('Plan é.pdf')
        expect(savedName(`https://s.example/x/abc?response-content-disposition=${encodeURIComponent("attachment; filename*=UTF-8''..%2F..%2Fetc")}`)).toBe('_.._etc')
        expect(savedName('https://s.example/x/notes.txt?a=1')).toBe('notes.txt')
        expect(savedName('https://s.example/')).toBe('file')
    })
})

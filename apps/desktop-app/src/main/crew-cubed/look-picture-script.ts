// [CREW-CUBED] Library pictures over picked cubes. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A picked cube shows over a library picture (pickHidesPicture), so a picture worn from the hub's picture
// editor has to drop the pick, or it would never show. The editor wears one through a server action called
// with (agentId, imageId) that answers { ok: true, look }: the page's fetch is watched for that answer, and
// the main process drops the pick (template-cubes.ts). Runs inside hostedPageScript's function;
// watchLookPictures() is called on every update.
export function lookPictureScript(): string {
    return `
    let lookPicturesWatched = false
    const AGENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    function pictureWornBy(init) {
        if (!init || String(init.method ?? 'GET').toUpperCase() !== 'POST' || typeof init.body !== 'string') return null
        const headers = new Headers(init.headers ?? {})
        if (!headers.has('next-action')) return null
        try {
            const args = JSON.parse(init.body)
            if (!Array.isArray(args) || args.length !== 2 || typeof args[0] !== 'string' || !AGENT_ID.test(args[0])) return null
            return typeof args[1] === 'string' ? args[0] : null
        } catch {
            return null
        }
    }

    function wornAnswer(text) {
        for (const line of text.split('\\n')) {
            const at = line.indexOf(':')
            if (at < 0) continue
            try {
                const value = JSON.parse(line.slice(at + 1))
                if (value && value.ok === true && value.look && typeof value.look.image?.id === 'string') return true
            } catch {}
        }
        return false
    }

    function watchLookPictures() {
        if (lookPicturesWatched || !window.crewCubedPage?.forgetCubePick) return
        lookPicturesWatched = true
        const pageFetch = window.fetch.bind(window)
        window.fetch = async (input, init) => {
            const answer = await pageFetch(input, init)
            const agentId = pictureWornBy(init)
            if (agentId && answer.ok) {
                answer.clone().text().then((text) => {
                    if (wornAnswer(text)) window.crewCubedPage.forgetCubePick(agentId)
                }, () => {})
            }
            return answer
        }
    }
`
}

// [CREW-CUBED] Cube portraits (docs/crew-cubed/cube-portraits.md). Added by Crew Cubed to its fork of
// Rerun (AGPL-3.0-only); not part of Rerun.
//
// The part of the hosted page script that puts a cube in every initials disc Rerun draws for a
// coworker without a picture in a white label workspace. Runs inside hostedPageScript's function,
// after templateCardsScript (it uses cubesForNames, CUBE_WORDS and cubePictures from there), and
// drawPortraitCubes() is called on every update.
export const PORTRAIT_FIBER_DEPTH = 30
export const DIALOG_NAME_MS = 10 * 60_000

export function portraitCubesScript(): string {
    return `
    let coworkerCubes = {}
    let chiefPicture = null
    const dialogNames = []
    const previewCubes = new Map()
    window.__crewCubedCoworkerCubes = (cubes) => { coworkerCubes = cubes && typeof cubes === 'object' ? cubes : {}; soon() }
    window.__crewCubedChief = (url) => { chiefPicture = typeof url === 'string' ? url : null; soon() }
    window.__crewCubedDialogNames = () => dialogNames.filter((entry) => Date.now() - entry.at < ${DIALOG_NAME_MS}).map((entry) => entry.name)

    function propsUp(node, test) {
        const key = Object.keys(node).find((name) => name.startsWith('__reactFiber$'))
        let fiber = key ? node[key] : null
        for (let depth = 0; fiber && depth < ${PORTRAIT_FIBER_DEPTH}; depth++, fiber = fiber.return) {
            const props = fiber.memoizedProps
            if (props && typeof props === 'object' && test(props)) return props
        }
        return null
    }

    function cubeOfName(name) {
        const trimmed = String(name ?? '').trim()
        return trimmed ? (cubesForNames([trimmed], CUBE_WORDS)[trimmed] ?? null) : null
    }

    function hashedCube(text) {
        let h = 0x811c9dc5
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
        return (h >>> 0) % CUBE_WORDS.length
    }

    const isBuddy = (props) => typeof props.agentId === 'string' && typeof props.size === 'number'
    const isChief = (props) => props.identity && typeof props.identity === 'object' && typeof props.identity.name === 'string' && 'imageUrl' in props.identity
    const isUseCase = (props) => props.useCase && Array.isArray(props.useCase.template?.agents) && typeof props.useCase.agent?.name === 'string'
    const isSuggestion = (props) => props.suggestion && typeof props.suggestion === 'object' && typeof props.suggestion.name === 'string' && typeof props.suggestion.kickoff === 'string'
    const isTemplate = (props) => props.template && typeof props.template === 'object' && Array.isArray(props.template.agents)

    // The New coworker dialog's preview: a buddy given its look and no name, inside a dialog with a
    // name field. Its cube follows the name typed, kept when a later step hides the field.
    function previewCube(disc, buddy) {
        if (!buddy.look || typeof buddy.look !== 'object' || buddy.name || buddy.agentId in coworkerCubes) return undefined
        const dialog = disc.closest('[role="dialog"]')
        if (!dialog) return undefined
        const field = dialog.querySelector('input:not([type]), input[type="text"]')
        const name = field ? field.value.trim() : null
        if (name !== null) {
            if (name && dialogNames.at(-1)?.name !== name) dialogNames.push({ name, at: Date.now() })
            if (dialogNames.length > 50) dialogNames.splice(0, dialogNames.length - 50)
            previewCubes.set(buddy.agentId, cubeOfName(name) ?? hashedCube(buddy.agentId))
        }
        return previewCubes.get(buddy.agentId) ?? hashedCube(buddy.agentId)
    }

    // A cube index, 'chief', or null to leave the disc as Rerun drew it.
    function cubeFor(disc) {
        if (propsUp(disc, isChief)) return 'chief'
        const useCase = propsUp(disc, isUseCase)?.useCase
        if (useCase) return cubesForNames(useCase.template.agents.map((agent) => String(agent.name ?? '')), CUBE_WORDS)[useCase.agent.name.trim()] ?? cubeOfName(useCase.agent.name)
        const suggestion = propsUp(disc, isSuggestion)?.suggestion
        if (suggestion) return cubeOfName(suggestion.name)
        const buddy = propsUp(disc, isBuddy)
        if (!buddy) return null
        const preview = previewCube(disc, buddy)
        if (preview !== undefined) return preview
        if (Number.isInteger(coworkerCubes[buddy.agentId])) return coworkerCubes[buddy.agentId]
        const template = propsUp(disc, isTemplate)?.template
        const names = template ? template.agents.map((agent) => String(agent.name ?? '')) : []
        if (buddy.name && names.includes(buddy.name)) return cubesForNames(names, CUBE_WORDS)[buddy.name.trim()] ?? cubeOfName(buddy.name)
        return cubeOfName(buddy.name)
    }

    function drawPortraitCubes() {
        if (!cubePictures) return
        for (const disc of document.querySelectorAll('span.bg-brand.font-semibold.absolute.inset-0')) {
            if (disc.querySelector('img:not([data-crew-cubed-cube])')) continue
            const cube = cubeFor(disc)
            const picture = cube === 'chief' ? chiefPicture : cube === null ? null : cubePictures[cube]
            let img = disc.querySelector(':scope > img[data-crew-cubed-cube]')
            if (!picture) {
                if (img) { img.remove(); disc.style.background = ''; disc.style.color = '' }
                continue
            }
            if (img?.dataset.crewCubedCube === String(cube)) continue
            img?.remove()
            img = document.createElement('img')
            img.dataset.crewCubedCube = String(cube)
            img.alt = ''
            img.draggable = false
            img.src = picture
            img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain'
            disc.style.background = 'transparent'
            disc.style.color = 'transparent'
            disc.appendChild(img)
        }
    }
    document.addEventListener('input', () => soon(), true)
`
}

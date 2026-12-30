// [CREW-CUBED] Custom cubes (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork of Rerun
// (AGPL-3.0-only); not part of Rerun.
//
// The part of the hosted page script that puts a button under the pictures a Crew Member can wear (Rerun's
// CoworkerImagePicker), which opens our own window. Found by the props the picker is given, not by its looks. Runs
// inside hostedPageScript's function, after faceMenuScript (fiberOf); drawMakeCube() is called on every update.
import { CUBE_MAKER_STRINGS } from '../../shared/crew-cube-maker/strings'

export const MAKE_CUBE_ATTRIBUTE = 'data-crew-cubed-make-cube'

export function makeCubeScript(): string {
    return `
    // The picker, and the Crew Member it dresses, above the input that uploads a picture.
    function picturePickerOf(input) {
        let picker = false
        for (let fiber = fiberOf(input), depth = 0; fiber && depth < 60; depth++, fiber = fiber.return) {
            const props = fiber.memoizedProps
            if (!props) continue
            if (typeof props.onPick === 'function' && typeof props.onUpload === 'function' && Array.isArray(props.library)) picker = true
            else if (picker && typeof props.agent?.id === 'string') return props.agent
        }
        return null
    }

    function drawMakeCube() {
        if (!window.crewCubedPage?.makeCube) return
        for (const input of document.querySelectorAll('input[type="file"][accept="image/png,image/jpeg,image/webp"]')) {
            const place = input.closest('.grid')?.parentElement?.closest('.items-center')
            if (!place || place.querySelector('[${MAKE_CUBE_ATTRIBUTE}]')) continue
            const agent = picturePickerOf(input)
            if (!agent) continue
            const button = document.createElement('button')
            button.type = 'button'
            button.setAttribute('${MAKE_CUBE_ATTRIBUTE}', agent.id)
            button.className = 'w-full rounded-xl border border-border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
            button.textContent = ${JSON.stringify(CUBE_MAKER_STRINGS.open)}
            button.addEventListener('click', () => {
                const worn = picturePickerOf(input)
                if (worn) window.crewCubedPage.makeCube(worn.id)
            })
            place.appendChild(button)
        }
    }
`
}

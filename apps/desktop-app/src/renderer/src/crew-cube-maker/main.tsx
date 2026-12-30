// [CREW-CUBED] Custom cubes (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork of Rerun
// (AGPL-3.0-only); not part of Rerun.
//
// A cube of the customer's own, made from parts: the same choices, in the same order, as on the phone.
import { cubeColorAt, CUSTOM_CUBE_CLOTHES_GROUPS, CUSTOM_CUBE_COLOR_NAMES, CUSTOM_CUBE_COLORS, CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_HELD, CUSTOM_CUBE_PART_NAMES, CUSTOM_CUBE_TEXTURES, customCubeCode, customCubeOf, drawableCubeColor, randomCustomCube, type CubePart, type CustomCube } from '@rerun/contracts'
import { StrictMode, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { CrewCubeMakerApi } from '../../../shared/crew-cube-maker/channels'
import { CUBE_MAKER_STRINGS as t } from '../../../shared/crew-cube-maker/strings'
import { cubePartUrl, wholeCube } from '../crew-cube/art'
import '../styles.css'
import './cube-maker.css'

declare global {
    interface Window {
        crewCubeMaker?: CrewCubeMakerApi
    }
}

const PORTRAIT = 520
const HUE_STEPS = 360
const HUES = `linear-gradient(to right, ${Array.from({ length: 13 }, (_, at) => cubeColorAt(at / 12)).join(', ')})`

function useDark(): void {
    const media = useMemo(() => matchMedia('(prefers-color-scheme: dark)'), [])
    useEffect(() => {
        const apply = () => void document.documentElement.classList.toggle('dark', media.matches)
        apply()
        media.addEventListener('change', apply)
        return () => media.removeEventListener('change', apply)
    }, [media])
}

function Portrait({ cube }: { cube: CustomCube }) {
    const canvas = useRef<HTMLCanvasElement>(null)
    const code = customCubeCode(cube)
    useEffect(() => {
        let live = true
        void wholeCube(cube, PORTRAIT).then(drawn => {
            const context = canvas.current?.getContext('2d')
            if (!live || !context) return
            context.clearRect(0, 0, PORTRAIT, PORTRAIT)
            context.drawImage(drawn, 0, 0)
        })
        return () => {
            live = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the code is the cube
    }, [code])
    return <canvas ref={canvas} className="maker-portrait" width={PORTRAIT} height={PORTRAIT} role="img" aria-label={t.cube} data-code={code} />
}

function Choice({ label, selected, onPick, className = '', children }: { label: string; selected: boolean; onPick: () => void; className?: string; children: ReactNode }) {
    return (
        <button type="button" role="radio" aria-checked={selected} aria-label={label} title={label} className={`maker-choice ${className}`} onClick={onPick}>
            {children}
        </button>
    )
}

const CLOTHES_GROUPS = ['womens', 'mens', 'anyones'] as const

type RowProps<Part extends string> = { title: string; parts: readonly Part[]; picture: (part: Part) => CubePart; worn: Part | null; onPick: (part: Part | null) => void; needed?: boolean }

function PartRow<Part extends keyof typeof CUSTOM_CUBE_PART_NAMES>({ title, parts, picture, worn, onPick, needed }: RowProps<Part>) {
    return (
        <section>
            <h2>{title}</h2>
            <div className="maker-row" role="radiogroup" aria-label={title}>
                {!needed && (
                    <Choice label={t.none} selected={worn === null} onPick={() => onPick(null)}>
                        <span className="maker-none">✕</span>
                    </Choice>
                )}
                {parts.map(part => (
                    <Choice key={part} label={CUSTOM_CUBE_PART_NAMES[part]} selected={worn === part} onPick={() => onPick(part)} className={needed ? 'maker-screen' : ''}>
                        <img src={cubePartUrl(picture(part))} alt="" draggable={false} decoding="async" />
                    </Choice>
                ))}
            </div>
        </section>
    )
}

export function CubeMaker({ api }: { api: CrewCubeMakerApi }) {
    const [name, setName] = useState('')
    const [cube, setCube] = useState<CustomCube | null>(null)
    const [hue, setHue] = useState(0)
    const [saving, setSaving] = useState(false)
    const [failure, setFailure] = useState<string | null>(null)
    useDark()

    useEffect(() => {
        const open = async () => {
            const wearer = await api.wearer()
            setName(wearer?.name ?? '')
            setCube(customCubeOf(wearer?.code) ?? randomCustomCube())
            setFailure(null)
        }
        const failed = (error: unknown) => {
            console.error('[crew-cube-maker] not opened', error)
            setFailure(t.saveFailed)
        }
        open().catch(failed)
        return api.onRefresh(() => void open().catch(failed))
    }, [api])

    if (!cube) return <main className="maker">{failure && <p className="maker-error">{failure}</p>}</main>

    const wear = (change: Partial<CustomCube>) => setCube({ ...cube, ...change })
    const save = async () => {
        setSaving(true)
        setFailure(null)
        const answer = await api.save(customCubeCode(cube))
        setSaving(false)
        if (answer.ok) api.close()
        else setFailure(answer.message ?? t.saveFailed)
    }

    return (
        <main className="maker maker-in">
            <aside>
                <h1>{name || t.title}</h1>
                <Portrait cube={cube} />
                <button type="button" className="maker-secondary" onClick={() => setCube(randomCustomCube())}>
                    {t.surprise}
                </button>
            </aside>
            <fieldset disabled={saving}>
                <section>
                    <h2>{t.rows.color}</h2>
                    <div className="maker-row" role="radiogroup" aria-label={t.rows.color}>
                        {CUSTOM_CUBE_COLORS.map(color => (
                            <Choice key={color} label={CUSTOM_CUBE_COLOR_NAMES[color]} selected={cube.color === color} onPick={() => wear({ color })} className="maker-color">
                                <span style={{ background: color }} />
                            </Choice>
                        ))}
                    </div>
                    <input
                        type="range"
                        className="maker-hue"
                        aria-label={t.anyColor}
                        min={0}
                        max={HUE_STEPS}
                        value={hue}
                        style={{ backgroundImage: HUES }}
                        onChange={event => {
                            const next = Number(event.target.value)
                            setHue(next)
                            wear({ color: drawableCubeColor(cubeColorAt(next / HUE_STEPS)) })
                        }}
                    />
                </section>
                <PartRow title={t.rows.texture} parts={CUSTOM_CUBE_TEXTURES} picture={texture => `swatch-${texture}`} worn={cube.texture} onPick={texture => wear({ texture })} />
                <PartRow title={t.rows.face} parts={CUSTOM_CUBE_FACES} picture={face => `face-${face}`} worn={cube.face} onPick={face => face && wear({ face })} needed />
                <PartRow title={t.rows.hat} parts={CUSTOM_CUBE_HATS} picture={hat => `hat-${hat}`} worn={cube.hat} onPick={hat => wear({ hat })} />
                {CLOTHES_GROUPS.map(group => (
                    <PartRow key={group} title={t.rows[group]} parts={CUSTOM_CUBE_CLOTHES_GROUPS[group]} picture={clothes => `wear-${clothes}`} worn={cube.clothes} onPick={clothes => wear({ clothes })} />
                ))}
                <PartRow title={t.rows.held} parts={CUSTOM_CUBE_HELD} picture={held => `hold-${held}`} worn={cube.held} onPick={held => wear({ held })} />
            </fieldset>
            <footer>
                {failure && (
                    <p className="maker-error" role="alert">
                        {failure}
                    </p>
                )}
                <button type="button" className="maker-secondary" onClick={() => api.close()}>
                    {t.cancel}
                </button>
                <button type="button" className="maker-primary" disabled={saving} aria-busy={saving} onClick={() => void save()}>
                    {t.save}
                </button>
            </footer>
        </main>
    )
}

const root = document.getElementById('root')
if (root && window.crewCubeMaker) {
    createRoot(root).render(
        <StrictMode>
            <CubeMaker api={window.crewCubeMaker} />
        </StrictMode>,
    )
}

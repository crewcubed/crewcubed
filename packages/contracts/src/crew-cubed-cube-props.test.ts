import { describe, expect, it } from 'vitest'
import { CUBE_WORDS_BY_INDEX, cubesForNames, cubesForTemplate, toolsSaying } from './crew-cubed-cube-props.js'
import { CUBE_NAMES } from './crew-cubed-cubes.js'

const cubeOf = (name: string) => CUBE_NAMES[cubesForTemplate([name])[name.trim()]]

describe('cube props', () => {
    it('matches what a cube holds to the coworker name', () => {
        expect(cubeOf('Lead Scout')).toBe('Dash')
        expect(cubeOf('Bookkeeper')).toBe('Leo')
        expect(cubeOf('Inbox Assistant')).toBe('Milo')
        expect(cubeOf('Support Agent')).toBe('Faye')
        expect(cubeOf('Appointment Setter')).toBe('Holly')
    })

    it('gives the same name the same cube every time', () => {
        expect(cubesForTemplate(['Zork'])['Zork']).toBe(cubesForTemplate([' zork '])['zork'])
    })

    it('never gives two coworkers of one template the same cube, whatever their order', () => {
        const names = ['Closer', 'Sales Rep', 'Deal Desk']
        const cubes = cubesForTemplate(names)
        expect(new Set(Object.values(cubes)).size).toBe(3)
        expect(cubesForTemplate([...names].reverse())).toEqual(cubes)
    })

    it('runs from its own source, as the desktop page script carries it', () => {
        const names = ['Lead Scout', 'Closer', 'Mystery']
        const copy = new Function(`return ${cubesForNames.toString()}`)() as typeof cubesForNames
        expect(copy(names, CUBE_WORDS_BY_INDEX)).toEqual(cubesForTemplate(names))
        const saying = new Function(`return ${toolsSaying.toString()}`)() as typeof toolsSaying
        expect(saying('Lead Scout', ['A', 'B'])).toBe(toolsSaying('Lead Scout', ['A', 'B']))
    })

    it('says the tools a different way per template', () => {
        expect(toolsSaying('Lead Scout', ['Gmail', 'Calendar', 'HubSpot'])).toMatch(/Gmail, Calendar and HubSpot$/)
        expect(toolsSaying('Lead Scout', [])).toBeNull()
        const sayings = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].map(name => toolsSaying(name, ['X'])))
        expect(sayings.size).toBeGreaterThan(3)
    })
})

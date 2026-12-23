// When a schedule Chief asks for runs: at most once a day, as a cron or one date for the hub, and in words for the card
// an admin reads (docs/crew-cubed/designs/chief-crew-manager.md).
import { z } from 'zod'

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const
type Day = (typeof DAYS)[number]
const WEEKDAYS: readonly Day[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be a time such as 08:30').describe('24-hour time, such as 08:30.')

const realDate = (text: string) => {
    const date = new Date(`${text}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text)
}

export const whenSchema = z
    .union([
        z.strictObject({ days: z.array(z.enum(DAYS)).min(1).max(7), time }),
        z.strictObject({ dayOfMonth: z.number().int().min(1).max(28), time }),
        z.strictObject({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date such as 2027-01-15').refine(realDate, 'is not a date'), time }),
    ])
    .describe('Weekly with `days`, monthly with `dayOfMonth` (1 to 28), or once with `date` (YYYY-MM-DD). Always with `time`.')
export type When = z.infer<typeof whenSchema>

export const timezoneSchema = z
    .string()
    .max(64)
    .refine(zone => {
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: zone })
            return /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(zone)
        } catch {
            return false
        }
    }, 'must be a time zone such as America/New_York')

// The moment a clock in `zone` shows `date` and `time`: the offset is read at that moment, twice for a clock change. Null
// for a time the clocks skip that day.
export function instantOf(date: string, clock: string, zone: string): Date | null {
    const wanted = Date.parse(`${date}T${clock}:00Z`)
    const shownAt = (at: number) => {
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(at).map(part => [part.type, part.value]))
        return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`)
    }
    let at = wanted
    for (let step = 0; step < 2; step++) at += wanted - shownAt(at)
    return shownAt(at) === wanted ? new Date(at) : null
}

export function timingOf(when: When, zone: string): { cron: string } | { runAt: string } {
    const [hour, minute] = when.time.split(':').map(Number)
    if ('days' in when) return { cron: `${minute} ${hour} * * ${daysOf(when.days).map(day => DAYS.indexOf(day)).join(',')}` }
    if ('dayOfMonth' in when) return { cron: `${minute} ${hour} ${when.dayOfMonth} * *` }
    return { runAt: instantOf(when.date, when.time, zone)?.toISOString() ?? '' }
}

const daysOf = (days: readonly Day[]): Day[] => DAYS.filter(day => days.includes(day))
const title = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

const longDate = (date: string) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(`${date}T00:00:00Z`))

// 09:00 as 9:00 AM.
function clockWords(time: string): string {
    const [hour = 0, minute = 0] = time.split(':').map(Number)
    return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

const zoneWords = (zone: string) => zone.replaceAll('_', ' ')

export function wordsOf(when: When, zone: string): string {
    const at = `at ${clockWords(when.time)}, ${zoneWords(zone)}`
    if ('dayOfMonth' in when) return `On day ${when.dayOfMonth} of every month ${at}`
    if ('date' in when) return `Once, ${longDate(when.date)} ${at}`
    const days = daysOf(when.days)
    if (days.length === 7) return `Every day ${at}`
    if (days.length === 5 && WEEKDAYS.every(day => days.includes(day))) return `Every weekday ${at}`
    return `Every ${days.map(title).join(', ')} ${at}`
}

// A schedule as the hub keeps it: in words when it has a shape above, else as it is.
export function currentWords(schedule: { cron?: string | null; runAt?: string | null; timezone?: string | null; everyWeeks?: number | null }): string {
    const zone = schedule.timezone ?? 'the workspace time zone'
    if (schedule.runAt) return `Once, ${schedule.runAt}`
    const cron = schedule.cron?.trim() ?? ''
    const weekly = cron.match(/^(\d{1,2}) (\d{1,2}) \* \* ([0-6](?:,[0-6])*|\*|1-5)$/)
    const monthly = cron.match(/^(\d{1,2}) (\d{1,2}) (\d{1,2}) \* \*$/)
    const clock = (hour: string, minute: string) => `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`
    const often = (schedule.everyWeeks ?? 1) > 1 ? ` (every ${schedule.everyWeeks} weeks)` : ''
    if (weekly) {
        const [, minute = '', hour = '', on = ''] = weekly
        const days = on === '*' ? [...DAYS] : on === '1-5' ? [...WEEKDAYS] : on.split(',').map(index => DAYS[Number(index)] as Day)
        return wordsOf({ days, time: clock(hour, minute) }, zone) + often
    }
    if (monthly) return wordsOf({ dayOfMonth: Number(monthly[3]), time: clock(monthly[2] ?? '', monthly[1] ?? '') }, zone)
    return `${cron || 'No time set'}, ${zoneWords(zone)}${often}`
}

import { describe, expect, it } from 'vitest'

import { currentWords, instantOf, timezoneSchema, timingOf, whenSchema, wordsOf } from './chief-when'

const NY = 'America/New_York'

describe('when a schedule runs', () => {
    it('writes a cron that runs at most once a day, and says it in words', () => {
        const weekdays = whenSchema.parse({ days: ['friday', 'monday', 'tuesday', 'wednesday', 'thursday', 'monday'], time: '08:30' })
        expect(timingOf(weekdays, NY)).toEqual({ cron: '30 8 * * 1,2,3,4,5' })
        expect(wordsOf(weekdays, NY)).toBe('Every weekday at 8:30 AM, America/New York')
        const some = whenSchema.parse({ days: ['saturday', 'monday'], time: '00:05' })
        expect(timingOf(some, NY)).toEqual({ cron: '5 0 * * 1,6' })
        expect(wordsOf(some, NY)).toBe('Every Monday, Saturday at 12:05 AM, America/New York')
        const monthly = whenSchema.parse({ dayOfMonth: 28, time: '17:00' })
        expect(timingOf(monthly, NY)).toEqual({ cron: '0 17 28 * *' })
        expect(wordsOf(monthly, NY)).toBe('On day 28 of every month at 5:00 PM, America/New York')
    })

    it('reads one date on the clock of its own zone, winter and summer', () => {
        expect(instantOf('2027-01-15', '09:00', NY)?.toISOString()).toBe('2027-01-15T14:00:00.000Z')
        expect(instantOf('2027-07-15', '09:00', NY)?.toISOString()).toBe('2027-07-15T13:00:00.000Z')
        expect(instantOf('2027-03-14', '09:00', NY)?.toISOString()).toBe('2027-03-14T13:00:00.000Z')
        expect(instantOf('2027-07-15', '09:00', 'Asia/Kolkata')?.toISOString()).toBe('2027-07-15T03:30:00.000Z')
        expect(instantOf('2027-03-14', '02:30', NY)).toBeNull()
        const once = whenSchema.parse({ date: '2027-01-15', time: '09:00' })
        expect(wordsOf(once, NY)).toBe('Once, Friday, January 15, 2027 at 9:00 AM, America/New York')
    })

    it.each([{ days: [], time: '08:30' }, { days: ['monday'], time: '8:30' }, { days: ['monday'], time: '24:00' }, { dayOfMonth: 31, time: '08:30' }, { date: '2027-02-30', time: '08:30' }, { days: ['monday'], time: '08:30', cron: '* * * * *' }, { cron: '* * * * *' }])('refuses %j', bad => {
        expect(whenSchema.safeParse(bad).success).toBe(false)
    })

    it('knows a time zone from anything else', () => {
        expect(timezoneSchema.safeParse(NY).success).toBe(true)
        expect(timezoneSchema.safeParse('UTC').success).toBe(true)
        for (const bad of ['Mars/Base', '', 'New York', '+02:00']) expect(timezoneSchema.safeParse(bad).success, bad).toBe(false)
    })

    it('reads back what the workspace has, in words or as it is', () => {
        expect(currentWords({ cron: '30 8 * * 1-5', timezone: NY })).toBe('Every weekday at 8:30 AM, America/New York')
        expect(currentWords({ cron: '0 9 * * *', timezone: 'UTC' })).toBe('Every day at 9:00 AM, UTC')
        expect(currentWords({ cron: '0 9 * * 1', timezone: 'UTC', everyWeeks: 2 })).toBe('Every Monday at 9:00 AM, UTC (every 2 weeks)')
        expect(currentWords({ cron: '*/5 * * * *', timezone: 'UTC' })).toBe('*/5 * * * *, UTC')
    })
})

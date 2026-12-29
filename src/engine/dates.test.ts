import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, isFromWrongClock, isTimeZone, localDay } from './dates.ts'

const at = (iso: string, timeZone: string) => localDay({ now: Date.parse(iso), timeZone })

describe('localDay', () => {
  it('changes exactly at local midnight', () => {
    expect(at('2026-03-10T23:59:59.999Z', 'UTC')).toBe('2026-03-10')
    expect(at('2026-03-11T00:00:00.000Z', 'UTC')).toBe('2026-03-11')
    expect(at('2026-01-05T04:59:59Z', 'America/New_York')).toBe('2026-01-04')
    expect(at('2026-01-05T05:00:00Z', 'America/New_York')).toBe('2026-01-05')
  })
  it('follows daylight saving time', () => {
    // London: midnight is 00:00Z in winter and 23:00Z in summer.
    expect(at('2026-03-28T23:30:00Z', 'Europe/London')).toBe('2026-03-28')
    expect(at('2026-03-29T23:30:00Z', 'Europe/London')).toBe('2026-03-30')
  })
  it('pads and handles the new year and leap days', () => {
    expect(at('2027-01-01T03:00:00Z', 'America/Los_Angeles')).toBe('2026-12-31')
    expect(at('2028-02-29T12:00:00Z', 'UTC')).toBe('2028-02-29')
  })
  it('gives different days in different zones at one instant', () => {
    expect(at('2026-06-01T10:30:00Z', 'Pacific/Kiritimati')).toBe('2026-06-02')
    expect(at('2026-06-01T10:30:00Z', 'Pacific/Pago_Pago')).toBe('2026-05-31')
  })
})

describe('daysBetween and addDays', () => {
  it('count calendar days', () => {
    expect(daysBetween('2026-05-01', '2026-05-01')).toBe(0)
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(daysBetween('2026-01-02', '2025-12-31')).toBe(-2)
  })
  it('add across months and years, both ways', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-03-28', 30)).toBe('2026-04-27')
  })
})

describe('isTimeZone', () => {
  it('knows real zones only', () => {
    expect(isTimeZone('Europe/London')).toBe(true)
    expect(isTimeZone('Mars/Olympus')).toBe(false)
  })
})

describe('isFromWrongClock', () => {
  it('allows one day ahead, which travel can cause', () => {
    expect(isFromWrongClock('2026-05-01', '2026-05-01')).toBe(false)
    expect(isFromWrongClock('2026-05-02', '2026-05-01')).toBe(false)
    expect(isFromWrongClock('2026-05-03', '2026-05-01')).toBe(true)
    expect(isFromWrongClock('2026-01-01', '2026-05-01')).toBe(false)
  })
})

/**
 * Local calendar days. A day is a "YYYY-MM-DD" string, so comparing days is comparing strings and
 * counting days never depends on how long a day was (DST makes some 23 or 25 hours long).
 */

export type Day = string

/** Everything the engine needs to know about "now". */
export interface Clock {
  /** Milliseconds since the epoch, e.g. Date.now(). */
  now: number
  /** IANA name, e.g. Intl.DateTimeFormat().resolvedOptions().timeZone. */
  timeZone: string
}

const DAY_MS = 86_400_000

/** One per time zone, because making one is far slower than using it. */
const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const known = formatters.get(timeZone)
  if (known) return known
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  formatters.set(timeZone, formatter)
  return formatter
}

export function localDay({ now, timeZone }: Clock): Day {
  const parts = formatterFor(timeZone).formatToParts(now)
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? ''
  return `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}`
}

export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

/** Calendar days from `from` to `to`. Negative when `to` is earlier. */
export function daysBetween(from: Day, to: Day): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)
}

export function addDays(day: Day, count: number): Day {
  return new Date(Date.parse(day) + count * DAY_MS).toISOString().slice(0, 10)
}

/**
 * True when `day` is so far ahead of `today` that only a wrong clock explains it.
 * One day ahead is normal: flying west can take the local date back to yesterday.
 */
export function isFromWrongClock(day: Day, today: Day): boolean {
  return daysBetween(today, day) > 1
}

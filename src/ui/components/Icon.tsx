const PATHS = {
  home: 'M4 11.5 12 4l8 7.5M6.5 10v9.5h11V10M10 19.5v-5h4v5',
  review: 'M4.5 12a7.5 7.5 0 0 1 13-5.1L20 9.5M20 4.5v5h-5M19.5 12a7.5 7.5 0 0 1-13 5.1L4 14.5M4 19.5v-5h5',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5 10 17.5 19.5 7',
  cross: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z',
  back: 'M14.5 5.5 8 12l6.5 6.5',
  down: 'M5.5 9.5 12 16l6.5-6.5',
  forward: 'M9.5 5.5 16 12l-6.5 6.5',
  hint: 'M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.5 10.9V17h7v-2.6A6 6 0 0 0 12 3.5Z',
  book: 'M12 6.5c-2-1.5-4.5-2-8-2v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2Zm0 0v13',
  play: 'M8 5.5v13l11-6.5z',
  shield: 'M12 3.5 19 6v6c0 4.5-3 7.3-7 8.5-4-1.2-7-4-7-8.5V6z',
  flag: 'M6.5 20.5v-16M6.5 5h11.5l-3 4 3 4H6.5',
  bookmark: 'M7 4h10v16l-5-4-5 4z',
  bookmarked: 'M7 4h10v16l-5-4-5 4z',
  branch: 'M7 20.5V4M7 15c0-4 10-2.5 10-7.5M13.5 10.5 17 7l3.5 3.5',
  copy: 'M9 9h10v11H9zM15 9V4.5H5V15h4',
  share: 'M12 15V4M8 7.5 12 3.5l4 4M5.5 12v8h13v-8',
  link: 'M9 6h9v9M18 6 7 17',
  mic: 'M12 3.5a3 3 0 0 1 3 3V12a3 3 0 0 1-6 0V6.5a3 3 0 0 1 3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  stop: 'M7 7h10v10H7z',
  sound: 'M4 9.5v5h3.5L12.5 19V5L7.5 9.5zM16 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
} as const

export type IconName = keyof typeof PATHS

const FILLED: readonly IconName[] = ['play', 'shield', 'bookmarked', 'stop']

/** Decorative. Put the meaning in nearby text or an accessible name. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill={FILLED.includes(name) ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}

export function Star({ lit, size = 22 }: { lit: boolean; size?: number }) {
  return (
    <svg className={`star ${lit ? 'is-lit' : ''}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 16.8 6.3 20l1.4-6.3L2.9 9.4l6.4-.7z" />
    </svg>
  )
}

export function Stars({ count, size }: { count: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <Star key={n} lit={n <= count} {...(size === undefined ? {} : { size })} />
      ))}
    </span>
  )
}

export function Flame({ lit, size = 24 }: { lit: boolean; size?: number }) {
  return (
    <svg className={`flame ${lit ? 'is-lit' : ''}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path className="flame-outer" d="M12.5 2c.6 4 6.5 6.3 6.5 12.2A7 7 0 0 1 5 14.2c0-2.6 1.3-4.4 2.6-5.9.4 1.5 1 2.2 1.9 2.7C9.3 7.5 10 4.3 12.5 2Z" />
      <path className="flame-inner" d="M12.3 12.5c.4 1.7 2.7 2.6 2.7 4.9a3 3 0 0 1-6 0c0-1.9 2-2.9 3.3-4.9Z" />
    </svg>
  )
}

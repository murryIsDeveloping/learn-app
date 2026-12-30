import type { Scene } from '../scenes/index.ts'
import type { Theme } from './prefs.ts'

/** The --bg of styles/quiet.css. */
const QUIET_BAR = { light: '#e7eaeb', dark: '#14181a' }

let current: { theme: Theme; bar: Scene['bar'] } | null = null
/** How many parts of the page asked for calm colours. */
let quietParts = 0

/** Also colours the phone's status bar, which only knows the phone's own theme. */
function colorBar(): void {
  if (!current) return
  const { theme, bar } = current
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.media.includes('dark') ? 'dark' : 'light'
    meta.content = (quietParts > 0 ? QUIET_BAR : bar)[theme === 'system' ? own : theme]
  }
}

export function applyTheme(theme: Theme, { className, bar }: Pick<Scene, 'className' | 'bar'>): void {
  document.documentElement.dataset['theme'] = theme
  document.documentElement.className = className
  current = { theme, bar }
  colorBar()
}

/** Calm colours for serious lessons, whatever the theme is. They stay until everyone who asked for them has let go. */
export function holdQuiet(): () => void {
  const change = (by: 1 | -1) => {
    quietParts += by
    if (quietParts > 0) document.documentElement.dataset['tone'] = 'quiet'
    else delete document.documentElement.dataset['tone']
    colorBar()
  }
  change(1)
  return () => change(-1)
}

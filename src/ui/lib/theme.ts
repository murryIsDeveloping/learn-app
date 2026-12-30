import type { Scene } from '../scenes/index.ts'
import type { Theme } from './prefs.ts'

/** Also colours the phone's status bar, which only knows the phone's own theme. */
export function applyTheme(theme: Theme, { className, bar }: Pick<Scene, 'className' | 'bar'>): void {
  document.documentElement.dataset['theme'] = theme
  document.documentElement.className = className
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.media.includes('dark') ? 'dark' : 'light'
    meta.content = bar[theme === 'system' ? own : theme]
  }
}

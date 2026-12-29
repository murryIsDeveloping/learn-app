import type { Theme } from './prefs.ts'

const BAR = { light: '#e4e6f2', dark: '#14122b' }

/** Also colours the phone's status bar, which only knows the phone's own theme. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset['theme'] = theme
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.media.includes('dark') ? 'dark' : 'light'
    meta.content = BAR[theme === 'system' ? own : theme]
  }
}

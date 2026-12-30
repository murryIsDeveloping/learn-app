import { catalog } from '../../content/index.ts'
import { capital } from './count.ts'

/** Screens show their own "Boss" label, so a title that also starts with it would say it twice. */
export const shortTitle = (title: string): string => {
  const name = title.replace(/^boss:\s+(?=\S)/i, '')
  return name === title ? title : capital(name)
}

/** Names the lesson something came from, also when it is not in the app any more. */
export function sourceOf(from: { module: string; lesson: string }): string {
  const summary = catalog.getSummary(from.module, from.lesson)
  return summary ? `From ${shortTitle(summary.title)}` : `From ${from.module}/${from.lesson}, which is not in the app any more`
}

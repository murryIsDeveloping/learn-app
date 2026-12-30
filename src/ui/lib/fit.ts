/** Code and tables on a narrow screen: letters shrink a little when a line then fits, else it wraps. */
import type { CSSProperties } from 'react'

/** Longer lines wrap, in normal letters. */
export const MAX_FIT = 40
/** About all that fits on a 412px screen in the smallest letters. Columns are worth that. */
export const MAX_TABLE = 45

/** Has columns, which only make sense when a row stays on one line. */
export const isTableRow = (line: string): boolean => /\S(?: {2,}|\t| ?(?<!\|)\|(?!\|) ?)\S/.test(line.trim())

/** For the `--chars` rules in the styles. */
export function fitStyle(lines: readonly string[]): CSSProperties {
  const fitting = lines.filter((line) => line.trimEnd().length <= (isTableRow(line) ? MAX_TABLE : MAX_FIT))
  const chars = Math.max(1, ...fitting.map((line) => line.trimEnd().length))
  return { '--chars': chars } as CSSProperties
}

/** Splits off the indent, so that the rest of a long line can wrap below its start. */
export function splitIndent(line: string): { text: string; style: CSSProperties } {
  const text = line.trimStart()
  return { text, style: { '--indent': `${line.length - text.length}ch` } as CSSProperties }
}

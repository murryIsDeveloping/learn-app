import { Fragment, type ReactNode } from 'react'

/** Average width of a bold letter, as a share of the font size. */
const LETTER = 0.56

/** Places where a name such as `evil.example/pay` may break without looking broken. */
const parts = (text: string) => text.split(/(?<=[./_-])(?=[^\s./_-])/)

/** Lets long names break after a dot, slash, dash or underscore, before the browser breaks a word. */
export function breakable(text: string): ReactNode {
  return parts(text).map((part, index) => <Fragment key={index}>{index > 0 && <wbr />}{part}</Fragment>)
}

/** Roughly how wide the longest piece that must stay in one piece is, in pixels. */
export function widestPart(text: string, fontSize: number): number {
  const longest = Math.max(...text.split(/\s+/).flatMap(parts).map((part) => part.length))
  return Math.ceil(longest * fontSize * LETTER)
}

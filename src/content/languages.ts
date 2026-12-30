/** What the speech check must know about a language. Data only: the rules are in src/engine/judge.ts. */

const letters = (first: number, last: number): string => Array.from({ length: last - first + 1 }, (_, index) => String.fromCharCode(first + index)).join('')

/** Letters that stand for the same sound: each of `from` counts as the one in the same place of `to`. In this order. */
const SAME_SOUND: Readonly<Record<string, readonly { from: string; to: string }[]>> = {
  ja: [
    // Katakana and hiragana.
    { from: letters(0x30a1, 0x30f6), to: letters(0x3041, 0x3096) },
    { from: 'づぢ', to: 'ずじ' },
  ],
}

/** Languages written in several scripts at once. For all others the browser knows the one they use. */
const MIXED_SCRIPTS: Readonly<Record<string, readonly string[]>> = {
  Jpan: ['Hira', 'Kana', 'Hani'],
  Kore: ['Hang', 'Hani'],
  Hans: ['Hani'],
  Hant: ['Hani'],
}

export function foldLetters(text: string, lang: string): string {
  const pairs = SAME_SOUND[lang.toLowerCase().split('-')[0] ?? ''] ?? []
  return pairs.reduce((folded, { from, to }) => Array.from(folded, (letter) => to[from.indexOf(letter)] ?? letter).join(''), text)
}

/** True when the text has letters, and none of them is from a script that the language is written in. */
export function isOtherScript(text: string, lang: string): boolean {
  if (!/\p{L}/u.test(text)) return false
  try {
    const script = new Intl.Locale(lang).maximize().script
    if (script === undefined) return false
    const own = (MIXED_SCRIPTS[script] ?? [script]).map((name) => `\\p{scx=${name}}`).join('')
    return !new RegExp(`[${own}]`, 'u').test(text)
  } catch {
    // An unknown language or script. Then nothing can be said about it.
    return false
  }
}

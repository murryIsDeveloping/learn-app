/** Light syntax colouring for any language: strings, comments and numbers. */

export type TokenKind = 'plain' | 'string' | 'comment' | 'number'
export interface Token {
  kind: TokenKind
  text: string
}

const HASH_COMMENTS = /^(python|py|bash|sh|shell|yaml|yml|toml|ruby|rb|dockerfile|docker|ini|conf|nginx|env|text|r|perl)$/i
const DASH_COMMENTS = /^(sql|lua|haskell)$/i
const NO_SLASH_COMMENTS = /^(sql|python|py|bash|sh|shell|yaml|yml|toml|ruby|rb|html|xml|text|http|ini|env)$/i

export function tokenize(line: string, language: string): Token[] {
  const comments = [
    HASH_COMMENTS.test(language) ? '(?:^|(?<=\\s))#.*' : null,
    DASH_COMMENTS.test(language) ? '--.*' : null,
    NO_SLASH_COMMENTS.test(language) ? null : '(?<!:)\\/\\/.*|\\/\\*.*?(?:\\*\\/|$)',
    /^(html|xml)$/i.test(language) ? '<!--.*?(?:-->|$)' : null,
  ].filter((part) => part !== null)
  // In SQL a doubled quote is an escaped quote, which is the whole point of some lessons.
  const single = DASH_COMMENTS.test(language) ? "'(?:[^']|'')*'" : "'(?:[^'\\\\]|\\\\.)*'"
  const pattern = new RegExp(
    [
      `(?<string>${single}|"(?:[^"\\\\]|\\\\.)*"|\`(?:[^\`\\\\]|\\\\.)*\`)`,
      comments.length > 0 ? `(?<comment>${comments.join('|')})` : null,
      '(?<number>\\b\\d[\\d_.]*\\b)',
    ]
      .filter((part) => part !== null)
      .join('|'),
    'g',
  )
  const tokens: Token[] = []
  let position = 0
  for (const match of line.matchAll(pattern)) {
    if (match.index > position) tokens.push({ kind: 'plain', text: line.slice(position, match.index) })
    const kind = match.groups?.['string'] !== undefined ? 'string' : match.groups?.['comment'] !== undefined ? 'comment' : 'number'
    tokens.push({ kind, text: match[0] })
    position = match.index + match[0].length
  }
  if (position < line.length) tokens.push({ kind: 'plain', text: line.slice(position) })
  return tokens
}

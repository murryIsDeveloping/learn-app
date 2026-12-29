/** Parses the safe text subset: **bold**, *italic*, `code` and line breaks. Never produces HTML. */

export type RichNode =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'bold' | 'italic'; children: RichNode[] }
  | { type: 'break' }

// Code spans inside bold are skipped whole, because they may contain asterisks.
// Markers must hug their text, so "2 * 3 * 4" and "SELECT * FROM" stay as they are.
const PATTERN =
  /`([^`]+)`|\*\*(?=\S)((?:`[^`]*`|[^`])+?)(?<=\S)\*\*|\*([^\s*](?:[^*]*[^\s*])?)\*|(\n)/g

export function parseRichText(source: string): RichNode[] {
  const nodes: RichNode[] = []
  let position = 0
  for (const match of source.matchAll(PATTERN)) {
    if (match.index > position) {
      nodes.push({ type: 'text', text: source.slice(position, match.index) })
    }
    const [whole, code, bold, italic] = match
    if (code !== undefined) nodes.push({ type: 'code', text: code })
    else if (bold !== undefined) nodes.push({ type: 'bold', children: parseRichText(bold) })
    else if (italic !== undefined) nodes.push({ type: 'italic', children: parseRichText(italic) })
    else nodes.push({ type: 'break' })
    position = match.index + whole.length
  }
  if (position < source.length) nodes.push({ type: 'text', text: source.slice(position) })
  return nodes
}

/** For accessible names, where markup would be read aloud. */
export function toPlainText(source: string): string {
  const flatten = (nodes: RichNode[]): string =>
    nodes
      .map((node) => {
        if (node.type === 'break') return ' '
        return 'text' in node ? node.text : flatten(node.children)
      })
      .join('')
  return flatten(parseRichText(source))
}

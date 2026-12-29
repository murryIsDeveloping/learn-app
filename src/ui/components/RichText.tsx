import { Fragment, type ReactNode } from 'react'
import { parseRichText, type RichNode } from '../lib/rich-text.ts'

type RenderText = (text: string) => ReactNode

function renderNodes(nodes: readonly RichNode[], renderText: RenderText): ReactNode {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={index}>{renderText(node.text)}</Fragment>
      case 'code':
        return (
          <code key={index} className="inline-code">
            {renderText(node.text)}
          </code>
        )
      case 'bold':
        return <strong key={index}>{renderNodes(node.children, renderText)}</strong>
      case 'italic':
        return <em key={index}>{renderNodes(node.children, renderText)}</em>
      case 'break':
        return <br key={index} />
    }
  })
}

/** Lesson text as React nodes. `renderText` can replace parts of the text, such as gaps to fill. */
export function RichText({
  text,
  renderText = (part) => part,
}: {
  text: string
  renderText?: RenderText
}) {
  return <>{renderNodes(parseRichText(text), renderText)}</>
}

import { tokenize } from '../lib/highlight.ts'

export function CodeLine({ text, language }: { text: string; language: string }) {
  if (text === '') return <>{'\u200b'}</>
  return (
    <>
      {tokenize(text, language).map((token, index) =>
        token.kind === 'plain' ? token.text : <span key={index} className={`tok-${token.kind}`}>{token.text}</span>,
      )}
    </>
  )
}

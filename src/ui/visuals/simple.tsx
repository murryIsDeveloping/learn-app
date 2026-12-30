import type { CSSProperties, ReactNode } from 'react'
import type { VisualOf } from '../../content/index.ts'
import { RichText } from '../components/RichText.tsx'
import { fitStyle, isTableRow, splitIndent } from '../lib/fit.ts'
import { CodeLine } from './CodeLine.tsx'
import { ToneBadge } from './tone.tsx'

const delay = (index: number) => ({ '--i': index }) as CSSProperties

/** Shells inside shells, outermost first. */
export function LayersVisual({ visual }: { visual: VisualOf<'layers'> }) {
  return visual.layers.reduceRight<ReactNode>(
    (inside, layer, index) => (
      <div
        key={index}
        className={`layer tone-${layer.tone ?? 'neutral'} ${inside === null ? 'is-core' : ''}`}
        style={delay(index)}
      >
        <div className="layer-text">
          {layer.icon && <span className="layer-icon" aria-hidden="true">{layer.icon}</span>}
          <span>
            <strong>{layer.label}</strong>
            {layer.detail && <small><RichText text={layer.detail} /></small>}
          </span>
          <ToneBadge tone={layer.tone ?? 'neutral'} />
        </div>
        {inside}
      </div>
    ),
    null,
  )
}

const LONG_LINE = 34

export function CompareVisual({ visual }: { visual: VisualOf<'compare'> }) {
  const sides = [visual.left, visual.right]
  const isStacked = sides.some((side) => side.lines.some((line) => line.length > LONG_LINE))
  return (
    <div className={`compare ${isStacked ? 'is-stacked' : ''}`}>
      {sides.map((side, index) => (
        <section key={index} className={`compare-side tone-${side.tone}`} aria-label={side.title}>
          <h2>
            <span>{side.title}</span>
            <ToneBadge tone={side.tone} />
          </h2>
          <ul>
            {side.lines.map((line, lineIndex) => (
              <li key={lineIndex}><RichText text={line} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function CodeVisual({ visual }: { visual: VisualOf<'code'> }) {
  return (
    <figure className="code-figure">
      <div className="screen code-box" role="group" aria-label={`Code, ${visual.language}`}>
        <span className="code-language" aria-hidden="true">{visual.language}</span>
        <code className="code-lines" style={fitStyle(visual.lines)}>
          {visual.lines.map((line, index) => {
            const isMarked = visual.highlight?.includes(index + 1)
            const { text, style } = splitIndent(line)
            return (
              <span key={index} className={`code-line ${isMarked ? 'is-marked' : ''}`}>
                <span className="code-gutter" aria-hidden="true">{isMarked ? '▸' : ''}{index + 1}</span>
                <span className="code-text" style={style}>
                  {isMarked && <span className="sr-only">Highlighted: </span>}
                  <CodeLine text={text} language={visual.language} />
                </span>
              </span>
            )
          })}
        </code>
      </div>
      {visual.caption && <figcaption><RichText text={visual.caption} /></figcaption>}
    </figure>
  )
}

const TERMINAL_SIGN = { input: '›', output: '', error: '✕', success: '✓' } as const
const TERMINAL_WORD = { input: 'Typed: ', output: '', error: 'Error: ', success: 'Success: ' } as const

export function TerminalVisual({ visual }: { visual: VisualOf<'terminal'> }) {
  return (
    <div className="screen terminal" style={fitStyle(visual.lines.map((line) => line.text).filter(isTableRow))} role="group" aria-label="Terminal">
      {visual.lines.map((line, index) => (
        <div key={index} className={`terminal-line is-${line.kind}`} style={delay(index)}>
          <span className="terminal-sign" aria-hidden="true">{TERMINAL_SIGN[line.kind]}</span>
          <span>
            <span className="sr-only">{TERMINAL_WORD[line.kind]}</span>
            {line.text || '\u200b'}
          </span>
        </div>
      ))}
    </div>
  )
}

export function BarsVisual({ visual }: { visual: VisualOf<'bars'> }) {
  // Percentages are shares of 100, so 87% must not fill the whole track.
  const largest = Math.max(...visual.items.map((item) => item.value), visual.unit?.trim().startsWith('%') ? 100 : 0)
  return (
    <figure className="bars">
      <ul>
        {visual.items.map((item, index) => (
          <li key={index} className={`tone-${item.tone ?? 'neutral'}`} style={delay(index)}>
            <span className="bars-label">
              {item.label}
              <ToneBadge tone={item.tone ?? 'neutral'} />
            </span>
            <span className="bars-value">
              {item.value.toLocaleString('en')}
              {visual.unit && <small> {visual.unit}</small>}
            </span>
            <span className="bars-track" aria-hidden="true">
              <span style={{ width: `${largest > 0 ? Math.max((item.value / largest) * 100, item.value > 0 ? 1.5 : 0) : 0}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {visual.caption && <figcaption><RichText text={visual.caption} /></figcaption>}
    </figure>
  )
}

export function TimelineVisual({ visual }: { visual: VisualOf<'timeline'> }) {
  return (
    <ol className="timeline">
      {visual.events.map((event, index) => (
        <li key={index} className={`tone-${event.tone ?? 'neutral'}`} style={delay(index)}>
          <span className="timeline-dot" aria-hidden="true">{event.icon ?? index + 1}</span>
          <div>
            <strong>{event.label} <ToneBadge tone={event.tone ?? 'neutral'} /></strong>
            <p><RichText text={event.detail} /></p>
          </div>
        </li>
      ))}
    </ol>
  )
}

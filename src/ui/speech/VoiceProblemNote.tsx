import { useEffect, useRef } from 'react'
import { PROBLEM_TEXT, type VoiceProblem } from './problems.ts'

export function VoiceProblemNote({ problem }: { problem: VoiceProblem }) {
  const { title, help } = PROBLEM_TEXT[problem]
  const note = useRef<HTMLDivElement>(null)
  // On a small screen it would start below the edge. Newer browsers return a promise, which is no cleanup for React.
  useEffect(() => {
    void note.current?.scrollIntoView?.({ block: 'nearest' })
  }, [problem])
  return (
    <div ref={note} className="voice-problem" role="alert">
      <strong>{title}</strong>
      <p>{help}</p>
    </div>
  )
}

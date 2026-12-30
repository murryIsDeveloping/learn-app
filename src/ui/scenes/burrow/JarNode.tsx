import type { NodeStatus } from '../../../engine/index.ts'

const GLASS = 'M13 20h34q5 4 5 11v18q0 7-7 7H15q-7 0-7-7V31q0-7 5-11z'

/** A lesson on the way: a jar to fill, or one that is full and closed. */
export function JarNode({ status, size = 56 }: { status: NodeStatus; size?: number }) {
  return (
    <svg className={`jar-node is-${status}`} viewBox="0 0 60 60" width={size} height={size} aria-hidden="true">
      <path className="jar-glass" d={GLASS} />
      {status === 'completed' && <><path className="jar-filling" d="M12 31q9-5 18 0t18 0v17q0 4-4 4H16q-4 0-4-4z" /><path className="jar-check" d="M21 40l7 7 13-14" /><path className="jar-lid" d="M11 7h38v13H11z" /></>}
      {status === 'available' && <path className="jar-shine" d="M17 29v14" />}
    </svg>
  )
}

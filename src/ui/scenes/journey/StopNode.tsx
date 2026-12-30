import type { NodeStatus } from '../../../engine/index.ts'

/** A lesson on the line. */
export function StopNode({ status, size = 50 }: { status: NodeStatus; size?: number }) {
  return (
    <svg className={`stop-node is-${status}`} viewBox="0 0 60 60" width={size} height={size} aria-hidden="true">
      <circle className="stop-ring" cx="30" cy="30" r="25" />
      {status === 'completed' ? <path className="stop-check" d="M18 31l8 8 16-18" /> : <circle className="stop-dot" cx="30" cy="30" r={status === 'available' ? 13 : 8} />}
    </svg>
  )
}

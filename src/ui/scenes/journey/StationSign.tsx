/** The name board of a station. Plain text, so that it grows with the size the learner has set. */
export function StationSign({ place, local, previous, next, isLocked = false }: {
  place: string
  /** The name in its own script. Decoration only: nothing in the app needs reading it. */
  local?: string | undefined
  previous?: string | undefined
  next?: string | undefined
  isLocked?: boolean
}) {
  return (
    <div className={`station ${isLocked ? 'is-locked' : ''}`}>
      <div className="station-name">
        {local && <small aria-hidden="true">{local}</small>}
        <strong>{place}</strong>
      </div>
      <div className="station-bar" aria-hidden="true"><span>{previous}</span><i /><span>{next}</span></div>
    </div>
  )
}

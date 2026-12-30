import { Stamp } from './Stamp.tsx'
import type { StampMotif } from '../../../content/index.ts'

export interface StampPlace {
  id: string
  place: string
  icon: string
  motif?: StampMotif | undefined
  /** What the unit there is about. */
  title: string
  /** When it was collected, already written out, or null. */
  collected: string | null
}

export function StampBook({ places }: { places: readonly StampPlace[] }) {
  return (
    <ul className="stamp-book">
      {places.map(({ title, collected, ...place }, index) => (
        <li key={place.id} className={collected === null ? 'is-empty' : ''}>
          <Stamp {...place} number={index + 1} isEmpty={collected === null} size={158} />
          <strong>{place.place}</strong>
          <small>{collected === null ? <>{title !== place.place && title}<span className="sr-only">{title !== place.place && ', '}not collected yet</span></> : <><span className="sr-only">Collected: </span>{collected}</>}</small>
        </li>
      ))}
    </ul>
  )
}

/** The stamp of a unit that was just finished, on its own piece of paper. */
export function NewStamp({ place, have, total, next }: { place: Omit<StampPlace, 'collected' | 'title'> & { number: number }; have: number; total: number; /** Null at the end of the line. */ next: string | null }) {
  return (
    <div className="new-stamp">
      <div className="stamp-sheet"><Stamp {...place} /></div>
      <div>
        <small>New stamp</small>
        <strong>{place.place}</strong>
        <p>{have} of {total} in your stamp book. {next ? `Next stop: ${next}.` : 'That was the end of the line.'}</p>
      </div>
    </div>
  )
}

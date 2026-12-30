import { CAR_WIDTH, carStarts } from './journey.ts'

const WHEELS = [16, 32, CAR_WIDTH - 36, CAR_WIDTH - 20]

function Car({ isFront }: { isFront: boolean }) {
  return (
    <>
      <path className="car-body" d={isFront ? 'M0 6q0-6 6-6h66c22 0 36 16 42 34 2 7-1 12-8 12H0z' : `M0 6q0-6 6-6h${CAR_WIDTH - 12}q6 0 6 6v40H0z`} />
      <path className="car-stripe" d={isFront ? `M1.5 26h${CAR_WIDTH - 11}c4 6 6 13 4 17q-2 2-5 2H1.5z` : `M1.5 26h${CAR_WIDTH - 3}v19H1.5z`} />
      <path className="car-line" d={`M1.5 30h${isFront ? CAR_WIDTH - 9 : CAR_WIDTH - 3}`} />
      {(isFront ? [10, 31, 52] : [10, 33, 56, 79]).map((x) => <rect key={x} className="car-window" x={x} y="8" width="15" height="13" rx="3" />)}
      {isFront && (
        <>
          <path className="car-window" d="M77 8h3c10 1 17 6 22 13H77q-3 0-3-3v-7q0-3 3-3z" />
          <circle className="car-light" cx="107" cy="36" r="3.6" />
        </>
      )}
      {WHEELS.map((x) => <circle key={x} className="car-wheel" cx={x} cy="49" r="6" />)}
    </>
  )
}

/** Part of a drawing. The train faces right, and its front is the last car. */
export function Train({ cars, x = 0, y = 0 }: { cars: number; x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="train">
        <path className="car-coupling" d={carStarts(cars).slice(1).map((start) => `M${start - 8} 40h9`).join('')} />
        {carStarts(cars).map((start, index) => (
          <g key={start} transform={`translate(${start} 0)`}><Car isFront={index === cars - 1} /></g>
        ))}
        <path className="car-pantograph" d="M47 0l10-11-10-8M48-19h16" />
      </g>
    </g>
  )
}

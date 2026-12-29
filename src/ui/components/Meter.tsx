export function Meter({
  value,
  max,
  label,
  tone = 'lamp',
}: {
  value: number
  max: number
  label: string
  tone?: 'lamp' | 'mod' | 'good'
}) {
  const share = max > 0 ? Math.min(1, value / max) : 0
  return (
    <div
      className={`meter is-${tone}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      aria-valuetext={`${value} of ${max}`}
    >
      <span style={{ width: `${share * 100}%` }} />
    </div>
  )
}

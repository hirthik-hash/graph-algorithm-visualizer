/**
 * What the current step means, and the colour key, right under the canvas (UI
 * phase 3). Props only, so it can be tested without a store.
 */
import { explainEvent } from '../engine/explain'
import type { AlgorithmEvent } from '../engine/events'
import { legendFor } from './stepLegend'

interface StepNowViewProps {
  events: readonly AlgorithmEvent[]
  /** How many events have been applied. */
  position: number
  labelOf: (id: string) => string
}

/** "examined edge" becomes the classes "swatch swatch--examined swatch--edge". */
const swatchClass = (kind: string) => ['swatch', ...kind.split(' ').map((part) => `swatch--${part}`)].join(' ')

export default function StepNowView({ events, position, labelOf }: StepNowViewProps) {
  if (events.length === 0) return null
  const current = events[position - 1]
  return (
    <div className="step-now">
      <p className="step-explanation" aria-live="polite">
        {current === undefined ? 'Press Step or Play to begin.' : explainEvent(current, labelOf)}
      </p>
      <ul className="legend" aria-label="Colour key">
        {legendFor(events).map((entry) => (
          <li key={entry.label}>
            {entry.kind !== 'numbered' && <span className={swatchClass(entry.kind)} aria-hidden="true" />}
            {entry.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

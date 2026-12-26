/**
 * The list of steps in the Explain tab (UI phase 3). It shows only the steps
 * reached so far (unless "Show all steps" is pressed) and keeps the current one
 * in view by scrolling inside its own box, never the page.
 */
import { useEffect, useRef, useState } from 'react'
import { explainEvent } from '../engine/explain'
import type { AlgorithmEvent } from '../engine/events'

interface EventLogProps {
  events: readonly AlgorithmEvent[]
  position: number
  labelOf: (id: string) => string
}

export default function EventLog({ events, position, labelOf }: EventLogProps) {
  const [showAll, setShowAll] = useState(false)
  const listRef = useRef<HTMLOListElement | null>(null)

  useEffect(() => {
    const list = listRef.current
    const current = list?.querySelector('[aria-current="step"]')
    if (!list || !current) return
    const offset = current.getBoundingClientRect().top - list.getBoundingClientRect().top
    list.scrollTop += offset - list.clientHeight / 2
  }, [position, showAll])

  const shown = showAll ? events : events.slice(0, position)

  return (
    <>
      <button type="button" onClick={() => setShowAll((value) => !value)}>
        {showAll ? 'Hide later steps' : 'Show all steps'}
      </button>
      <ol className="event-log" aria-label="Events" ref={listRef}>
        {shown.map((event, i) => (
          <li
            key={i}
            className={i === position - 1 ? 'current' : i < position ? 'done' : ''}
            aria-current={i === position - 1 ? 'step' : undefined}
          >
            {explainEvent(event, labelOf)}
          </li>
        ))}
      </ol>
    </>
  )
}

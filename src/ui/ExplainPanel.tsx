/**
 * The Explain tab (v2.1 Day 18): what the current step of the run means, in plain
 * English, with the deeper "Why" breakdown when the algorithm has one and the event
 * log below (EventLog.tsx). The same sentence also sits under the canvas, which is
 * the one announced to screen readers (UI phase 3).
 */
import { explainEvent } from '../engine/explain'
import { buildStepReasoning } from '../engine/reasoning'
import EventLog from './EventLog'
import { useGraphStore } from './graphStore'
import { usePlaybackStore } from './playbackStore'

export default function ExplainPanel() {
  const graph = useGraphStore((s) => s.graph)
  const algorithm = usePlaybackStore((s) => s.algorithm)
  const engine = usePlaybackStore((s) => s.engine)

  const labelOf = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id

  if (engine === null) {
    return (
      <section className="panel explain">
        <h2>Explain</h2>
        <p className="empty">
          {algorithm === null
            ? 'Choose an algorithm under the canvas, then press Step or Play. Each step is explained here.'
            : 'Press Step or Play under the canvas to start. Each step is explained here.'}
        </p>
      </section>
    )
  }

  const reasoning = engine.currentEvent === null ? null : buildStepReasoning(engine.eventsSoFar, labelOf)

  return (
    <section className="panel explain">
      <h2>Explain</h2>

      <p className="step-explanation">
        {engine.currentEvent === null ? 'Press Step or Play to begin.' : explainEvent(engine.currentEvent, labelOf)}
      </p>

      {reasoning !== null && (
        <div className="step-reasoning" aria-live="polite">
          <p className="step-reasoning-title">Why:</p>
          <ol>
            {reasoning.lines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </div>
      )}

      <EventLog events={engine.events} position={engine.position} labelOf={labelOf} />
    </section>
  )
}

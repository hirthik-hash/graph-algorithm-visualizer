/**
 * The Explain tab (v2.1 Day 18): what the current step of the run means, in plain
 * English, with the deeper "Why" breakdown when the algorithm has one and the full
 * event log below. The controls that drive the run are in the dock under the canvas.
 */
import { explainEvent } from '../engine/explain'
import { buildStepReasoning } from '../engine/reasoning'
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

      <p className="step-explanation" aria-live="polite">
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

      <ol className="event-log" aria-label="Events">
        {engine.events.map((event, i) => (
          <li
            key={i}
            className={i === engine.position - 1 ? 'current' : i < engine.position ? 'done' : ''}
            aria-current={i === engine.position - 1 ? 'step' : undefined}
          >
            {explainEvent(event, labelOf)}
          </li>
        ))}
      </ol>
    </section>
  )
}

/**
 * The prompt for an empty canvas (v2.1 Day 21): a way to start without drawing.
 * It takes the chosen algorithm and the action as props, like GeneratorForm, so it
 * can be rendered and tested without a store; EmptyCanvasPrompt.tsx connects it.
 * It sits under the canvas, so it never blocks the click that draws a first node.
 */
import type { Algorithm } from '../engine/algorithm'
import type { Graph } from '../model/graph'
import { exampleFor } from '../engine/exampleGraphs'
import { EMPTY_STATE_NODE_COUNT, emptyStateActions } from './emptyStateChoices'
import { generateForChoice } from './generatorChoice'

interface EmptyCanvasViewProps {
  /** The algorithm chosen in the dock, or null. */
  algorithm: Algorithm | null
  /** Receives the generated graph (the store's replaceGraph). */
  onGenerate: (graph: Graph) => void
  /** The one-press first run; shown while no algorithm is chosen. */
  onTryDijkstra?: (() => void) | undefined
}

export default function EmptyCanvasView({ algorithm, onGenerate, onTryDijkstra }: EmptyCanvasViewProps) {
  const actions = emptyStateActions(algorithm)
  const example = algorithm === null ? undefined : exampleFor(algorithm.id)
  return (
    <section className="empty-canvas" aria-label="Start a graph">
      <div className="empty-canvas-card">
        <h2>Start a graph</h2>
        <div className="empty-canvas-actions">
          {algorithm === null && onTryDijkstra !== undefined && (
            <button type="button" onClick={onTryDijkstra}>
              Try Dijkstra
            </button>
          )}
          {actions.map((action) => (
            <button
              key={action.shape}
              type="button"
              onClick={() =>
                onGenerate(
                  generateForChoice(action.shape, algorithm, {
                    nodeCount: EMPTY_STATE_NODE_COUNT,
                    directed: false,
                    weighted: true,
                    seed: Math.floor(Math.random() * 2 ** 31),
                  }),
                )
              }
            >
              {action.label}
            </button>
          ))}
          {example !== undefined && (
            <button type="button" onClick={() => onGenerate(example.graph)}>
              Load an example
            </button>
          )}
        </div>
        <p className="hint">Or click anywhere on the canvas to add a node, then click one node and another to connect them.</p>
        {algorithm === null && <p className="hint">Choose an algorithm first to get a graph that suits it.</p>}
      </div>
    </section>
  )
}

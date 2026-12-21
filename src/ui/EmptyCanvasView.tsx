/**
 * The prompt over an empty canvas (v2.1 Day 21): a way to start without drawing.
 * It takes the chosen algorithm and the action as props, like GeneratorForm, so it
 * can be rendered and tested without a store; EmptyCanvasPrompt.tsx connects it.
 * The prompt covers only its own card: the rest of the canvas still takes clicks,
 * so drawing a first node works as before.
 */
import type { Algorithm } from '../engine/algorithm'
import type { Graph } from '../model/graph'
import { EMPTY_STATE_NODE_COUNT, emptyStateActions } from './emptyStateChoices'
import { generateForChoice } from './generatorChoice'

interface EmptyCanvasViewProps {
  /** The algorithm chosen in the dock, or null. */
  algorithm: Algorithm | null
  /** Receives the generated graph (the store's replaceGraph). */
  onGenerate: (graph: Graph) => void
}

export default function EmptyCanvasView({ algorithm, onGenerate }: EmptyCanvasViewProps) {
  const actions = emptyStateActions(algorithm)
  return (
    <section className="empty-canvas" aria-label="Start a graph">
      <div className="empty-canvas-card">
        <h2>Start a graph</h2>
        <div className="empty-canvas-actions">
          {actions.map((action) => (
            <button
              key={action.shape}
              type="button"
              onClick={() =>
                onGenerate(
                  generateForChoice(action.shape, algorithm, {
                    nodeCount: EMPTY_STATE_NODE_COUNT,
                    directed: false,
                    weighted: false,
                    seed: Math.floor(Math.random() * 2 ** 31),
                  }),
                )
              }
            >
              {action.label}
            </button>
          ))}
        </div>
        <p className="hint">Or click anywhere on the canvas to add a node, then click one node and another to connect them.</p>
        {algorithm === null && <p className="hint">Choose an algorithm first to get a graph that suits it.</p>}
      </div>
    </section>
  )
}

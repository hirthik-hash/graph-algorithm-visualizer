/**
 * The generator form (Day 12; "for the chosen algorithm" added Day 20). Purely a
 * front end over model/generator.ts and engine/algorithmGraphs.ts: it builds the
 * options from the controls and hands the result to onGenerate. The chosen
 * algorithm and the action come in as props (GeneratorPanel.tsx connects them to
 * the stores), so the form can be rendered and tested without any store.
 *
 * While an algorithm is chosen in the dock the shape list opens on "For the
 * chosen algorithm" (unless a shape was picked by hand), which lets the algorithm
 * decide direction, weights and size; the Directed and Weighted boxes are hidden
 * then, because they would not be used.
 */
import { useState } from 'react'
import { GRAPH_SHAPES, MAX_GENERATED_NODES } from '../model/generator'
import type { GraphShape } from '../model/generator'
import { algorithmModeHint, effectiveShape, generateForChoice } from './generatorChoice'
import type { ShapeChoice } from './generatorChoice'
import type { Algorithm } from '../engine/algorithm'
import type { Graph } from '../model/graph'

const SHAPE_LABEL: Record<GraphShape, string> = {
  random: 'Random',
  sparse: 'Sparse (tree + a few extra edges)',
  dense: 'Dense',
  complete: 'Complete',
  bipartite: 'Bipartite',
  dag: 'DAG (always directed, acyclic)',
  tree: 'Tree',
}

const DEFAULT_NODE_COUNT = 12

/** Clamps to a valid node count; a blank or non-numeric field falls back to the default rather than 1, so blurring a cleared field doesn't silently snap to the smallest possible graph. */
function clampNodeCount(raw: string): number {
  const parsed = Math.floor(Number(raw))
  if (!Number.isFinite(parsed) || raw.trim() === '') return DEFAULT_NODE_COUNT
  return Math.max(1, Math.min(MAX_GENERATED_NODES, parsed))
}

interface GeneratorFormProps {
  /** The algorithm chosen in the dock, or null. */
  algorithm: Algorithm | null
  /** Receives each generated graph (the store's replaceGraph). */
  onGenerate: (graph: Graph) => void
}

export default function GeneratorForm({ algorithm, onGenerate }: GeneratorFormProps) {
  // null = nothing picked by hand yet, so the shape follows the chosen algorithm (see effectiveShape).
  const [picked, setPicked] = useState<ShapeChoice | null>(null)
  // The text box holds whatever the person is CURRENTLY typing, including a
  // transient empty string or a partial number - it is only clamped into a
  // real node count on blur or when Generate is pressed. Clamping on every
  // keystroke (the Day 12 behavior) forced the field back to a minimum value
  // mid-edit, so clearing "1" and typing "8" produced "18": the field never
  // stayed empty long enough to receive a fresh digit.
  const [nodeCountText, setNodeCountText] = useState(String(DEFAULT_NODE_COUNT))
  const [directed, setDirected] = useState(false)
  const [weighted, setWeighted] = useState(false)

  const algorithmId = algorithm === null ? null : algorithm.id
  const canUseAlgorithm = effectiveShape('algorithm', algorithmId) === 'algorithm'
  const shape = effectiveShape(picked, algorithmId)
  const forAlgorithm = shape === 'algorithm' && algorithm !== null
  const hint = algorithm === null ? null : algorithmModeHint(algorithm.id, algorithm.name)

  const generate = () => {
    const nodeCount = clampNodeCount(nodeCountText)
    setNodeCountText(String(nodeCount))
    const seed = Math.floor(Math.random() * 2 ** 31)
    onGenerate(generateForChoice(shape, algorithm, { nodeCount, directed, weighted, seed }))
  }

  return (
    <section className="panel generator">
      <h2>Random graph generator</h2>
      <div className="row">
        <select aria-label="Shape" value={shape} onChange={(e) => setPicked(e.target.value as ShapeChoice)}>
          <option value="algorithm" disabled={!canUseAlgorithm}>
            {canUseAlgorithm ? 'For the chosen algorithm' : 'For the chosen algorithm (choose one first)'}
          </option>
          {GRAPH_SHAPES.map((s) => (
            <option key={s} value={s}>
              {SHAPE_LABEL[s]}
            </option>
          ))}
        </select>

        <label className="row">
          Nodes
          <input
            type="number"
            min={1}
            max={MAX_GENERATED_NODES}
            value={nodeCountText}
            onChange={(e) => setNodeCountText(e.target.value)}
            onBlur={() => setNodeCountText(String(clampNodeCount(nodeCountText)))}
          />
        </label>

        {shape !== 'algorithm' && (
          <>
            <label className="row">
              <input
                type="checkbox"
                checked={shape === 'dag' ? true : directed}
                disabled={shape === 'dag'}
                onChange={(e) => setDirected(e.target.checked)}
              />
              Directed
            </label>
            <label className="row">
              <input type="checkbox" checked={weighted} onChange={(e) => setWeighted(e.target.checked)} />
              Weighted
            </label>
          </>
        )}

        <button onClick={generate}>Generate</button>
      </div>
      <p className="hint">Generating replaces the current graph on the canvas.</p>
      {forAlgorithm && hint !== null && <p className="hint">{hint}</p>}
    </section>
  )
}

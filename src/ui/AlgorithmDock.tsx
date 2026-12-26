/**
 * The algorithm dock (v2.1 Day 18): everything for choosing and driving a run in
 * one place under the canvas, so it stays in view with the graph. The algorithm
 * picker (a searchable list with a description, what each algorithm needs and its
 * complexity, since Day 19, and a button that generates a graph for the chosen
 * algorithm, since Day 20), the start and goal selectors (called source and sink
 * for the flow algorithms), the notices that belong with them (why an algorithm
 * cannot run, size warnings, a run cleared by a graph edit), the play and step
 * buttons, the speed and the scrubber. The step explanation and the event log live
 * in the Explain tab. The keyboard shortcuts are registered here, so they work
 * from every tab.
 */
import { generateGraphFor, recipeFor } from '../engine/algorithmGraphs'
import { algorithmProblems } from '../engine/compare'
import { exampleFor } from '../engine/exampleGraphs'
import { algorithmScaleWarning } from '../engine/scaleWarnings'
import AlgorithmPicker from './AlgorithmPicker'
import { useGraphStore } from './graphStore'
import { DEFAULT_NODE_COUNT } from './generatorChoice'
import { endpointLabels } from './pickerLabels'
import { skipToKeyStep } from './keyStep'
import { usePlaybackShortcuts } from './usePlaybackShortcuts'
import { usePlaybackStore } from './playbackStore'

/** Speed 1..10 maps to a delay of 1200ms / speed. */
const delayToSpeed = (delayMs: number) => Math.min(10, Math.max(1, Math.round(1200 / delayMs)))
const speedToDelay = (speed: number) => Math.round(1200 / speed)

/** The size of the graph the picker's "generate a graph for this algorithm" button makes (the recipe moves it into its own limits). */
const GENERATED_NODE_COUNT = DEFAULT_NODE_COUNT

export default function AlgorithmDock() {
  usePlaybackShortcuts()

  const graph = useGraphStore((s) => s.graph)
  const replaceGraph = useGraphStore((s) => s.replaceGraph)

  const algorithm = usePlaybackStore((s) => s.algorithm)
  const startNodeId = usePlaybackStore((s) => s.startNodeId)
  const goalNodeId = usePlaybackStore((s) => s.goalNodeId)
  const engine = usePlaybackStore((s) => s.engine)
  const isPlaying = usePlaybackStore((s) => s.isPlaying)
  const delayMs = usePlaybackStore((s) => s.delayMs)
  const problems = usePlaybackStore((s) => s.problems)
  const invalidated = usePlaybackStore((s) => s.invalidated)

  const selectAlgorithm = usePlaybackStore((s) => s.selectAlgorithm)
  const setStartNode = usePlaybackStore((s) => s.setStartNode)
  const setGoalNode = usePlaybackStore((s) => s.setGoalNode)
  const play = usePlaybackStore((s) => s.play)
  const pause = usePlaybackStore((s) => s.pause)
  const stepForward = usePlaybackStore((s) => s.stepForward)
  const stepBack = usePlaybackStore((s) => s.stepBack)
  const reset = usePlaybackStore((s) => s.reset)
  const goToStep = usePlaybackStore((s) => s.goToStep)
  const setDelayMs = usePlaybackStore((s) => s.setDelayMs)

  const canRun = algorithm !== null
  const startValue = graph.nodes.some((n) => n.id === startNodeId) ? (startNodeId ?? '') : ''
  const goalValue = graph.nodes.some((n) => n.id === goalNodeId) ? (goalNodeId ?? '') : ''
  const needsGoal = algorithm?.requirements.goalNode === true
  const labels = endpointLabels(algorithm)
  const warning = problems.length === 0 && algorithm !== null ? algorithmScaleWarning(graph, algorithm) : null

  // The picker shows its generate button only for an algorithm that has a graph recipe.
  const generateForAlgorithm =
    algorithm !== null && recipeFor(algorithm.id) !== undefined
      ? () =>
          replaceGraph(
            generateGraphFor(algorithm, { nodeCount: GENERATED_NODE_COUNT, seed: Math.floor(Math.random() * 2 ** 31) }),
          )
      : undefined

  // The Load an example button of the picker, with the sentence on what to watch for.
  const built = algorithm === null ? undefined : exampleFor(algorithm.id)
  const example =
    built === undefined ? undefined : { title: built.title, teaches: built.teaches, load: () => replaceGraph(built.graph) }

  return (
    <section className="panel playback dock" aria-label="Algorithm controls">
      <AlgorithmPicker
        selected={algorithm}
        problemsFor={(a) => algorithmProblems(graph, a)}
        onChoose={selectAlgorithm}
        onGenerate={generateForAlgorithm}
        example={example}
      />

      <div className="row">
        <select
          aria-label={`${labels.start} node`}
          value={startValue}
          onChange={(e) => setStartNode(e.target.value === '' ? null : e.target.value)}
        >
          <option value="">{`${labels.start}: first node`}</option>
          {graph.nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {`${labels.start}: ${n.label ?? n.id}`}
            </option>
          ))}
        </select>

        {needsGoal && (
          <select
            aria-label={`${labels.goal} node`}
            value={goalValue}
            onChange={(e) => setGoalNode(e.target.value === '' ? null : e.target.value)}
          >
            <option value="">{`${labels.goal}: last node`}</option>
            {graph.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {`${labels.goal}: ${n.label ?? n.id}`}
              </option>
            ))}
          </select>
        )}
      </div>

      {problems.length > 0 && (
        <div role="alert" className="notice">
          <strong>Can&rsquo;t run {algorithm?.name ?? 'this'} on the current graph:</strong>
          <ul>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {warning !== null && (
        <p className="notice notice--warn" role="status">
          {warning}
        </p>
      )}

      {invalidated && problems.length === 0 && (
        <p className="notice" role="status">
          The graph changed, so the previous run was cleared. Press Play or Step to run again.
        </p>
      )}

      <div className="row buttons">
        <button onClick={stepBack} disabled={!engine || engine.isAtStart} aria-label="Step back">
          &#9664; Back
        </button>
        {isPlaying ? (
          <button onClick={pause}>Pause</button>
        ) : (
          <button onClick={play} disabled={!canRun}>
            {engine?.isAtEnd ? 'Replay' : 'Play'}
          </button>
        )}
        <button onClick={stepForward} disabled={!canRun || (engine?.isAtEnd ?? false)} aria-label="Step forward">
          Step &#9654;
        </button>
        <button onClick={skipToKeyStep} disabled={!canRun || (engine?.isAtEnd ?? false)}>
          Next key step
        </button>
        <button onClick={reset} disabled={!engine || engine.isAtStart}>
          Reset
        </button>
      </div>

      <label className="row">
        Speed
        <input
          type="range"
          min={1}
          max={10}
          value={delayToSpeed(delayMs)}
          onChange={(e) => setDelayMs(speedToDelay(Number(e.target.value)))}
        />
      </label>

      {engine && (
        <label className="row">
          Step {engine.position} / {engine.length}
          <input
            type="range"
            aria-label="Scrub through steps"
            min={0}
            max={engine.length}
            value={engine.position}
            onChange={(e) => goToStep(Number(e.target.value))}
          />
        </label>
      )}

      {canRun && <p className="hint">Keyboard: &larr; / &rarr; to step, Space to play/pause, Home to reset, End to jump to the end.</p>}
    </section>
  )
}

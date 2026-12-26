/**
 * "Next key step" (UI phase 3): jumps over routine events (queue and stack
 * traffic, looking at an edge) to the next step that changes a result. It only
 * moves the cursor of a finished run; no algorithm is involved.
 */
import type { AlgorithmEvent, AlgorithmEventType } from '../engine/events'
import { usePlaybackStore } from './playbackStore'

/** A Record, so a new event type does not compile until someone decides which kind it is. */
const IS_KEY: Record<AlgorithmEventType, boolean> = {
  visit_node: false,
  enqueue: false,
  dequeue: false,
  relax_edge: false,
  flow_update: false,
  update_distance: true,
  mark_visited: true,
  negative_cycle_detected: true,
  matrix_update: true,
  add_to_mst: true,
  reject_edge: true,
  scc_found: true,
  bridge_found: true,
  articulation_point_found: true,
  augment_path: true,
  min_cut_found: true,
  trail_edge: true,
  color_node: true,
  rank_update: true,
  assign_community: true,
  subset_layer: true,
  finish: true,
}

/** The position just after the next key event, or the end of the run. position = events already applied. */
export function nextKeyPosition(events: readonly AlgorithmEvent[], position: number): number {
  const i = events.findIndex((event, index) => index >= position && IS_KEY[event.type])
  return i === -1 ? events.length : i + 1
}

/** The dock button: starts the run if needed, then jumps. */
export function skipToKeyStep(): void {
  if (usePlaybackStore.getState().engine === null) usePlaybackStore.getState().run()
  const { engine, goToStep } = usePlaybackStore.getState()
  if (engine !== null) goToStep(nextKeyPosition(engine.events, engine.position))
}

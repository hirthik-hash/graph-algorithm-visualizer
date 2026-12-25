/**
 * The "Try Dijkstra" button of the empty canvas (UI phase 2): loads the weighted
 * example, chooses Dijkstra and forgets any start or goal from an earlier graph,
 * so the next thing to press is Play.
 */
import { getAlgorithmById } from '../algorithms/registry'
import { exampleFor } from '../engine/exampleGraphs'
import { useGraphStore } from './graphStore'
import { usePlaybackStore } from './playbackStore'

export function tryDijkstra(): void {
  const dijkstra = getAlgorithmById('dijkstra')
  const example = exampleFor('dijkstra')
  if (dijkstra === undefined || example === undefined) return
  useGraphStore.getState().replaceGraph(example.graph)
  const playback = usePlaybackStore.getState()
  playback.selectAlgorithm(dijkstra)
  playback.setStartNode(null)
  playback.setGoalNode(null)
}

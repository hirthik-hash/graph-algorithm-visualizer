/**
 * The empty-canvas prompt (v2.1 Day 21): connects EmptyCanvasView to the stores.
 * App.tsx shows it under the canvas while the graph has no nodes.
 */
import EmptyCanvasView from './EmptyCanvasView'
import { useGraphStore } from './graphStore'
import { usePlaybackStore } from './playbackStore'
import { tryDijkstra } from './tryDijkstra'

export default function EmptyCanvasPrompt() {
  const replaceGraph = useGraphStore((s) => s.replaceGraph)
  const algorithm = usePlaybackStore((s) => s.algorithm)
  return <EmptyCanvasView algorithm={algorithm} onGenerate={replaceGraph} onTryDijkstra={tryDijkstra} />
}

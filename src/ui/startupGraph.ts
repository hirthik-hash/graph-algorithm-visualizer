/**
 * What is on the canvas when the page opens, and keeping it (UI phase 4).
 *
 * The graph is saved in the browser after every change and restored on the next
 * visit. A share link wins over the saved graph; the saved one is put in the undo
 * history first, so Ctrl+Z brings your own graph back. This runs once from
 * main.tsx, before anything is drawn, so a link works whichever tab is showing.
 */
import { addEdge, addNode, createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { readGraphFromUrl } from '../model/urlShare'
import { useGraphStore } from './graphStore'

export const SAVE_KEY = 'graph-visualizer:graph'

type SavingStorage = Pick<Storage, 'getItem' | 'setItem'>

/** The saved graph, rebuilt through the model so anything damaged is rejected, or null. */
export function parseSavedGraph(text: string | null): Graph | null {
  if (text === null) return null
  try {
    const data = JSON.parse(text) as Graph
    if (data.schemaVersion !== 1 || typeof data.directed !== 'boolean' || typeof data.weighted !== 'boolean') return null
    let graph = createGraph({ directed: data.directed, weighted: data.weighted })
    for (const node of data.nodes) graph = addNode(graph, node)
    for (const edge of data.edges) graph = addEdge(graph, edge)
    return graph
  } catch {
    return null
  }
}

/** Restores the saved graph, applies a share link, then saves every change. Returns a function that stops saving. */
export function startGraphPersistence(url: string, storage: SavingStorage | null, clearLink: () => void): () => void {
  const save = (graph: Graph) => {
    try {
      storage?.setItem(SAVE_KEY, JSON.stringify(graph))
    } catch {
      // Storage full or blocked: the app keeps working, it just will not remember.
    }
  }

  let saved: Graph | null = null
  try {
    saved = parseSavedGraph(storage?.getItem(SAVE_KEY) ?? null)
  } catch {
    // Reading is blocked: start empty.
  }
  if (saved !== null) useGraphStore.setState({ graph: saved })

  try {
    const shared = readGraphFromUrl(url)
    if (shared !== null) {
      useGraphStore.getState().replaceGraph(shared)
      clearLink()
      save(useGraphStore.getState().graph)
    }
  } catch (err) {
    useGraphStore.setState({ notice: err instanceof Error ? err.message : String(err) })
  }

  return useGraphStore.subscribe((state, previous) => {
    if (state.graph !== previous.graph) save(state.graph)
  })
}

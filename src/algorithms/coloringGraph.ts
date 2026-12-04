/**
 * The graph as the coloring algorithms see it (v2, Day 11): a SIMPLE UNDIRECTED
 * graph on node indices. Edge direction and weights are ignored, parallel
 * edges are merged into one adjacency, and a node with an edge to itself is
 * reported separately because no proper coloring exists for such a graph (a
 * node cannot differ from itself). For narration, the first edge joining each
 * adjacent pair is remembered.
 */
import type { Graph } from '../model/graph'

export interface ColoringGraph {
  nodeIds: string[]
  /** neighbors[i]: the distinct nodes adjacent to node i, in the order they were first met. */
  neighbors: number[][]
  /** The first edge joining each adjacent pair (see pairKey). */
  edgeBetween: Map<string, string>
  /** The first node with an edge to itself, if any. */
  selfLoopNode: string | null
}

export function pairKey(a: number, b: number): string {
  return a < b ? `${a},${b}` : `${b},${a}`
}

export function buildColoringGraph(graph: Graph): ColoringGraph {
  const nodeIds = graph.nodes.map((n) => n.id)
  const index = new Map(nodeIds.map((id, i) => [id, i]))
  const neighbors: number[][] = nodeIds.map(() => [])
  const edgeBetween = new Map<string, string>()
  let selfLoopNode: string | null = null
  for (const edge of graph.edges) {
    const a = index.get(edge.source)
    const b = index.get(edge.target)
    if (a === undefined || b === undefined) continue
    if (a === b) {
      if (selfLoopNode === null) selfLoopNode = edge.source
      continue
    }
    const key = pairKey(a, b)
    if (edgeBetween.has(key)) continue // a parallel edge adds nothing
    edgeBetween.set(key, edge.id)
    neighbors[a].push(b)
    neighbors[b].push(a)
  }
  return { nodeIds, neighbors, edgeBetween, selfLoopNode }
}

export function selfLoopReason(nodeId: string): string {
  return `no proper coloring exists because node ${nodeId} has an edge to itself`
}

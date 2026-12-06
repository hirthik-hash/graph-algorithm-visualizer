/**
 * The graph as the community algorithms see it (v2, Day 13): an UNDIRECTED
 * multigraph on node indices, plus modularity, the score that says how good a
 * grouping of the nodes is. Edge direction and weights are ignored. Parallel
 * edges are kept (each is one more tie between the same two nodes), and a
 * self-loop is kept as well, counting twice toward its node's degree.
 *
 * Modularity compares, for each community, the fraction of all edges that lie
 * inside it with the fraction a random graph of the same degrees would put
 * there: Q = sum over communities of (L_c / m - (D_c / 2m)^2), where L_c is the
 * number of edges with both ends in the community, D_c the total degree of its
 * nodes and m the number of edges. Q is 0 for everything in one community,
 * negative when the groups cut more edges than chance would, and approaches 1
 * for a graph made of clearly separate clusters.
 */
import type { Graph } from '../model/graph'

export interface CommunityGraph {
  nodeIds: string[]
  /** neighbors[i]: one entry per edge ending at node i (parallel edges repeat; self-loops are not listed). */
  neighbors: number[][]
  /** degree[i]: the number of edge ends at node i, a self-loop counting twice. */
  degree: number[]
  /** selfLoops[i]: how many self-loops node i has. */
  selfLoops: number[]
  /** m: the number of edges, each parallel edge and each self-loop counted once. */
  edgeCount: number
}

export function buildCommunityGraph(graph: Graph): CommunityGraph {
  const nodeIds = graph.nodes.map((n) => n.id)
  const index = new Map(nodeIds.map((id, i) => [id, i]))
  const neighbors: number[][] = nodeIds.map(() => [])
  const degree = new Array<number>(nodeIds.length).fill(0)
  const selfLoops = new Array<number>(nodeIds.length).fill(0)
  let edgeCount = 0
  for (const edge of graph.edges) {
    const a = index.get(edge.source)
    const b = index.get(edge.target)
    if (a === undefined || b === undefined) continue
    edgeCount++
    degree[a]++
    degree[b]++
    if (a === b) {
      selfLoops[a]++
    } else {
      neighbors[a].push(b)
      neighbors[b].push(a)
    }
  }
  return { nodeIds, neighbors, degree, selfLoops, edgeCount }
}

/** The modularity of a grouping: labels[i] is any number naming node i's community. 0 when there are no edges. */
export function modularityOf(g: CommunityGraph, labels: number[]): number {
  const m = g.edgeCount
  if (m === 0) return 0
  const internalEnds = new Map<number, number>() // each internal non-loop edge is seen from both of its ends
  const loops = new Map<number, number>()
  const totalDegree = new Map<number, number>()
  g.nodeIds.forEach((_, i) => {
    const label = labels[i]
    totalDegree.set(label, (totalDegree.get(label) ?? 0) + g.degree[i])
    loops.set(label, (loops.get(label) ?? 0) + g.selfLoops[i])
    for (const j of g.neighbors[i]) {
      if (labels[j] === label) internalEnds.set(label, (internalEnds.get(label) ?? 0) + 1)
    }
  })
  let q = 0
  for (const [label, d] of totalDegree) {
    const internalEdges = (internalEnds.get(label) ?? 0) / 2 + (loops.get(label) ?? 0)
    q += internalEdges / m - (d / (2 * m)) ** 2
  }
  return q
}

/**
 * Kosaraju's strongly connected components (v2, Core Algorithm Expansion,
 * Day 1). The two-pass counterpart to Tarjan's: same answer, different route,
 * so the comparison table can put them side by side.
 *
 * Pass 1: DFS over the graph as given, from every unvisited node in node
 * order. Each node's FINISH order (the moment it is marked visited) is
 * recorded in `finishOrder`.
 *
 * Pass 2: build the TRANSPOSE graph (every edge reversed, same edge id and
 * weight), then DFS the transpose starting from roots taken in REVERSE finish
 * order. Edges between components only point one way, so reversing them means
 * a pass-2 DFS cannot escape its own component: each DFS tree it grows is
 * exactly one strongly connected component, reported as scc_found when the
 * tree is complete (nodeIds are in the order pass 2 discovered them).
 *
 * Iterative (an explicit stack of frames), matching dfs.ts and tarjanScc.ts,
 * so a long chain cannot overflow the call stack.
 *
 * Event order (same shapes as DFS and Tarjan's, so existing highlighting and
 * explanations apply unchanged):
 *   entering a node -> enqueue (structure 'stack') + visit_node
 *   each edge       -> relax_edge
 *   leaving a node  -> dequeue + mark_visited
 *   finishing a pass-2 tree -> scc_found
 * Each node therefore gets visit_node / mark_visited twice, once per pass.
 *
 * IMPORTANT: relax_edge events in pass 2 have source and target SWAPPED
 * relative to how the edge is stored, because pass 2 walks the transpose. That
 * is intentional: it is the visual signal that tells pass 2 apart from pass 1.
 *
 * Requires a directed graph (SCCs are trivial in an undirected one). Considers
 * every node, so there is no start node. Components come out in topological
 * order of the condensation graph (Tarjan's finds them in reverse).
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { toAdjacencyList } from '../model/representations'

/** One outgoing step from a node: forward edges in pass 1, reversed edges in pass 2. */
interface Step {
  nodeId: string
  edgeId: string
  weight?: number
}

interface Frame {
  nodeId: string
  nextIndex: number
  steps: Step[]
}

export const kosarajuSccAlgorithm: Algorithm = {
  id: 'kosaraju-scc',
  name: "Kosaraju's Strongly Connected Components",
  category: 'connectivity',
  requirements: { graphType: 'directed' },

  run(graph) {
    const forward = new Map<string, Step[]>(toAdjacencyList(graph).map((entry) => [entry.nodeId, entry.neighbors]))

    // The transpose, built by hand: every edge reversed, keeping its id and weight.
    const transpose = new Map<string, Step[]>(graph.nodes.map((n) => [n.id, []]))
    for (const edge of graph.edges) {
      transpose.get(edge.target)?.push({
        nodeId: edge.source,
        edgeId: edge.id,
        ...(edge.weight === undefined ? {} : { weight: edge.weight }),
      })
    }

    const events: AlgorithmEvent[] = []
    const finishOrder: string[] = []
    const components: string[][] = []

    /**
     * One iterative DFS tree from `root`, over `adjacency`, skipping nodes in
     * `visited`. Returns the nodes in the order they were entered. Calls
     * onFinish(nodeId) as each node is marked visited.
     */
    const dfsTree = (
      root: string,
      adjacency: Map<string, Step[]>,
      visited: Set<string>,
      onFinish?: (nodeId: string) => void,
    ): string[] => {
      const entered: string[] = [root]
      visited.add(root)
      events.push({ type: 'enqueue', nodeId: root, structure: 'stack' })
      events.push({ type: 'visit_node', nodeId: root })
      const frames: Frame[] = [{ nodeId: root, nextIndex: 0, steps: adjacency.get(root) ?? [] }]

      while (frames.length > 0) {
        const frame = frames[frames.length - 1]
        if (frame.nextIndex < frame.steps.length) {
          const step = frame.steps[frame.nextIndex++]
          events.push({
            type: 'relax_edge',
            edgeId: step.edgeId,
            source: frame.nodeId,
            target: step.nodeId,
            ...(step.weight === undefined ? {} : { weight: step.weight }),
          })
          if (!visited.has(step.nodeId)) {
            visited.add(step.nodeId)
            entered.push(step.nodeId)
            events.push({ type: 'enqueue', nodeId: step.nodeId, structure: 'stack', fromNodeId: frame.nodeId })
            events.push({ type: 'visit_node', nodeId: step.nodeId })
            frames.push({ nodeId: step.nodeId, nextIndex: 0, steps: adjacency.get(step.nodeId) ?? [] })
          }
        } else {
          frames.pop()
          events.push({ type: 'dequeue', nodeId: frame.nodeId, structure: 'stack' })
          events.push({ type: 'mark_visited', nodeId: frame.nodeId })
          onFinish?.(frame.nodeId)
        }
      }
      return entered
    }

    // Pass 1: DFS the graph as given, recording finish order.
    const visited1 = new Set<string>()
    for (const node of graph.nodes) {
      if (visited1.has(node.id)) continue
      dfsTree(node.id, forward, visited1, (nodeId) => finishOrder.push(nodeId))
    }

    // Pass 2: DFS the transpose from roots in reverse finish order; each tree is one SCC.
    const visited2 = new Set<string>()
    for (let i = finishOrder.length - 1; i >= 0; i--) {
      const root = finishOrder[i]
      if (visited2.has(root)) continue
      const component = dfsTree(root, transpose, visited2)
      components.push(component)
      events.push({ type: 'scc_found', nodeIds: component })
    }

    events.push({ type: 'finish', result: { components, componentCount: components.length } })
    return events
  },
}

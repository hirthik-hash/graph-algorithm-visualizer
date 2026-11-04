/**
 * Bidirectional Search (v2, Day 2): finds a path with the FEWEST EDGES from a
 * start node to a goal node by running two breadth-first searches at once, one
 * forward from the start and one backward from the goal, until they meet.
 * Each search only has to reach about half the distance, so on branching
 * graphs it explores far fewer nodes than one search from the start.
 *
 * How it runs: the search with the smaller waiting frontier expands one whole
 * level at a time. Every edge examined is checked against the OTHER search's
 * discovered nodes; a hit is a candidate path (distance to here + 1 + distance
 * from there). The first hit does not end the run: the current level is
 * finished and the best candidate wins, which is what makes the path
 * shortest rather than merely the first one found.
 *
 * Directed graphs: the backward search walks edges in REVERSE (from the goal
 * toward the start), so its relax_edge events show source and target swapped
 * relative to how the edge is stored. That is intentional (same convention as
 * Kosaraju's pass 2). In an undirected graph both searches use the normal
 * adjacency.
 *
 * Edge weights are ignored: this minimises the number of edges, not total
 * weight (use Dijkstra or A* for that). Weights still appear on relax_edge
 * events when the graph is weighted.
 *
 * Events are the standard queue shapes (enqueue/dequeue with structure
 * 'queue', visit_node, relax_edge, mark_visited), so highlighting and
 * explanations work unchanged. Both searches share them, so the canvas shows
 * the two frontiers together; the finish result holds the answer:
 * { found, path, hops } (path and hops are null when the goal is unreachable).
 * Iterative, so a very long path cannot overflow the call stack.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { toAdjacencyList } from '../model/representations'

interface Step {
  nodeId: string
  edgeId: string
  weight?: number
}

/** One of the two searches. `parent` doubles as its "discovered" set (the root maps to null). */
interface Side {
  adjacency: Map<string, Step[]>
  parent: Map<string, string | null>
  dist: Map<string, number>
  queue: string[]
  head: number
}

interface Best {
  total: number
  path: string[]
}

function makeSide(adjacency: Map<string, Step[]>, root: string): Side {
  return {
    adjacency,
    parent: new Map<string, string | null>([[root, null]]),
    dist: new Map<string, number>([[root, 0]]),
    queue: [root],
    head: 0,
  }
}

/** Follows parent links from `from` back to the search's root: [from, ..., root]. */
function chain(parent: Map<string, string | null>, from: string): string[] {
  const out: string[] = []
  let cursor: string | null | undefined = from
  while (cursor !== null && cursor !== undefined) {
    out.push(cursor)
    cursor = parent.get(cursor)
  }
  return out
}

export const bidirectionalSearchAlgorithm: Algorithm = {
  id: 'bidirectional-search',
  name: 'Bidirectional Search',
  category: 'shortest-path',
  requirements: { startNode: true, goalNode: true },

  run(graph, options = {}) {
    const start = options.startNodeId
    const goal = options.goalNodeId
    const exists = (id: string | undefined): id is string => id !== undefined && graph.nodes.some((n) => n.id === id)
    if (!exists(start)) {
      throw new Error(`Bidirectional Search needs a start node that exists in the graph (got ${String(start)})`)
    }
    if (!exists(goal)) {
      throw new Error(`Bidirectional Search needs a goal node that exists in the graph (got ${String(goal)})`)
    }

    const events: AlgorithmEvent[] = []

    if (start === goal) {
      events.push({ type: 'enqueue', nodeId: start, structure: 'queue' })
      events.push({ type: 'dequeue', nodeId: start, structure: 'queue' })
      events.push({ type: 'visit_node', nodeId: start })
      events.push({ type: 'mark_visited', nodeId: start })
      events.push({ type: 'finish', result: { found: true, path: [start], hops: 0 } })
      return events
    }

    const forwardAdjacency = new Map<string, Step[]>(toAdjacencyList(graph).map((entry) => [entry.nodeId, entry.neighbors]))
    let backwardAdjacency = forwardAdjacency // undirected: the same lists work both ways
    if (graph.directed) {
      backwardAdjacency = new Map<string, Step[]>(graph.nodes.map((n) => [n.id, []]))
      for (const edge of graph.edges) {
        backwardAdjacency.get(edge.target)?.push({
          nodeId: edge.source,
          edgeId: edge.id,
          ...(graph.weighted ? { weight: edge.weight ?? 1 } : {}),
        })
      }
    }

    const forward = makeSide(forwardAdjacency, start)
    const backward = makeSide(backwardAdjacency, goal)
    const state: { best: Best | null } = { best: null }

    events.push({ type: 'enqueue', nodeId: start, structure: 'queue' })
    events.push({ type: 'enqueue', nodeId: goal, structure: 'queue' })

    /** Path through the edge u -> v where u belongs to `isForward`'s search and v to the other. */
    const buildPath = (isForward: boolean, u: string, v: string): string[] => {
      const fromStart = isForward ? chain(forward.parent, u).reverse() : chain(forward.parent, v).reverse()
      const toGoal = isForward ? chain(backward.parent, v) : chain(backward.parent, u)
      return [...fromStart, ...toGoal]
    }

    /** Expands one whole level of `side`, checking every examined edge against `other`. */
    const expandLevel = (side: Side, other: Side, isForward: boolean): void => {
      const levelEnd = side.queue.length
      while (side.head < levelEnd) {
        const u = side.queue[side.head++]
        const du = side.dist.get(u) ?? 0
        events.push({ type: 'dequeue', nodeId: u, structure: 'queue' })
        events.push({ type: 'visit_node', nodeId: u })

        for (const nb of side.adjacency.get(u) ?? []) {
          events.push({
            type: 'relax_edge',
            edgeId: nb.edgeId,
            source: u,
            target: nb.nodeId,
            ...(nb.weight === undefined ? {} : { weight: nb.weight }),
          })
          if (!side.parent.has(nb.nodeId)) {
            side.parent.set(nb.nodeId, u)
            side.dist.set(nb.nodeId, du + 1)
            side.queue.push(nb.nodeId)
            events.push({ type: 'enqueue', nodeId: nb.nodeId, structure: 'queue', fromNodeId: u })
          }
          const otherDist = other.dist.get(nb.nodeId)
          if (otherDist !== undefined) {
            const total = du + 1 + otherDist
            if (state.best === null || total < state.best.total) {
              state.best = { total, path: buildPath(isForward, u, nb.nodeId) }
            }
          }
        }

        events.push({ type: 'mark_visited', nodeId: u })
      }
    }

    while (state.best === null && forward.head < forward.queue.length && backward.head < backward.queue.length) {
      const forwardWaiting = forward.queue.length - forward.head
      const backwardWaiting = backward.queue.length - backward.head
      if (forwardWaiting <= backwardWaiting) expandLevel(forward, backward, true)
      else expandLevel(backward, forward, false)
    }

    const best = state.best
    events.push({
      type: 'finish',
      result: best === null ? { found: false, path: null, hops: null } : { found: true, path: best.path, hops: best.total },
    })
    return events
  },
}

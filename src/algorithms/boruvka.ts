/**
 * Boruvka's minimum spanning tree/forest (v2, Day 3): the third classic MST
 * algorithm, and the one that works in parallel rounds. In each round EVERY
 * component (at first, every single node) picks its own cheapest edge leading
 * out to a different component; all those edges are added at once, which
 * merges components. Repeat until no component has an outgoing edge. The
 * number of components at least halves each round, so there are at most
 * about log2(V) rounds.
 *
 * Compare: Prim's grows ONE tree from a start node; Kruskal's sorts all edges
 * and takes the cheapest safe one at a time; Boruvka's grows MANY trees at
 * once and joins them.
 *
 * Ties are broken by (weight, then edge order in the graph) everywhere. That
 * single consistent ranking is what guarantees the chosen edges can never
 * form a cycle, and it makes the result the same edge set Kruskal's picks
 * with the same tie-break.
 *
 * Event order per round: relax_edge for every edge that currently connects two
 * different components (the candidates; edges inside a component are skipped
 * silently), then add_to_mst for each distinct edge the components chose. An
 * edge picked by both of its components is added once. A candidate that is
 * not chosen is not rejected: it may still be chosen in a later round, so no
 * reject_edge is emitted. Standard events only, so highlighting and
 * explanations work unchanged.
 *
 * On a disconnected graph the result is a minimum spanning FOREST (one tree
 * per component); finish.result is { mstEdgeIds, totalWeight, treeCount,
 * rounds }. Works on undirected graphs. Weights default to 1 for an
 * unweighted graph (stored weights are ignored while "weighted" is off).
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { UnionFind } from './unionFind'

interface Candidate {
  edgeId: string
  source: string
  target: string
  weight: number
  order: number
}

/** The shared ranking: cheaper first, then earlier in the graph. */
const cheaper = (a: Candidate, b: Candidate) => a.weight < b.weight || (a.weight === b.weight && a.order < b.order)

export const boruvkaAlgorithm: Algorithm = {
  id: 'boruvka',
  name: "Boruvka's Algorithm (MST)",
  category: 'spanning-tree',
  requirements: { graphType: 'undirected' },

  run(graph) {
    const edges: Candidate[] = graph.edges.map((edge, order) => ({
      edgeId: edge.id,
      source: edge.source,
      target: edge.target,
      weight: graph.weighted ? (edge.weight ?? 1) : 1,
      order,
    }))
    const detailsOf = (c: Candidate) => ({
      edgeId: c.edgeId,
      source: c.source,
      target: c.target,
      ...(graph.weighted ? { weight: c.weight } : {}),
    })

    const sets = new UnionFind(graph.nodes.map((n) => n.id))
    const events: AlgorithmEvent[] = []
    const mstEdgeIds: string[] = []
    let totalWeight = 0
    let rounds = 0

    for (;;) {
      // Scan: every edge between two different components is a candidate for both of them.
      const cheapestOf = new Map<string, Candidate>() // component root -> its cheapest outgoing edge
      const roundEvents: AlgorithmEvent[] = []
      for (const c of edges) {
        const a = sets.find(c.source)
        const b = sets.find(c.target)
        if (a === b) continue // inside one component (also covers self-loops)
        roundEvents.push({ type: 'relax_edge', ...detailsOf(c) })
        for (const root of [a, b]) {
          const best = cheapestOf.get(root)
          if (best === undefined || cheaper(c, best)) cheapestOf.set(root, c)
        }
      }
      if (cheapestOf.size === 0) break // no component has an outgoing edge: done

      // Add every distinct chosen edge, cheapest first, then merge.
      const chosen = [...new Set(cheapestOf.values())].sort((x, y) => (cheaper(x, y) ? -1 : 1))
      rounds++
      events.push(...roundEvents)
      for (const c of chosen) {
        if (!sets.union(c.source, c.target).merged) continue // cannot happen with the consistent ranking; defensive
        events.push({ type: 'add_to_mst', ...detailsOf(c) })
        mstEdgeIds.push(c.edgeId)
        totalWeight += c.weight
      }
    }

    events.push({ type: 'finish', result: { mstEdgeIds, totalWeight, treeCount: sets.componentCount, rounds } })
    return events
  },
}

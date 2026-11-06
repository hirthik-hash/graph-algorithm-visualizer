/**
 * Johnson's all-pairs shortest paths (v2, Day 4): shortest paths between EVERY
 * pair of nodes, allowing negative edge weights (but not negative cycles).
 * It gets Dijkstra's speed on sparse graphs by first removing the negative
 * edges with a change of weights:
 *
 *   1. Potentials (Bellman-Ford). Give every node a potential h(v): its
 *      shortest distance from an imaginary extra source that has a 0-weight
 *      edge to every node. Nothing is drawn for that source: every node simply
 *      starts at 0 and Bellman-Ford runs over the real edges. If an edge can
 *      still be shortened after V-1 passes there is a negative cycle, the run
 *      stops there (negative_cycle_detected) and finish.negativeCycle is true.
 *   2. Reweight. Replace each edge weight w(u,v) by w(u,v) + h(u) - h(v). The
 *      potentials guarantee this is never negative, and every path between the
 *      same two nodes changes by the same amount (h(start) - h(end)), so the
 *      shortest paths do not change. No events: it is a bookkeeping step.
 *   3. Dijkstra from every node on the reweighted edges, then undo the change:
 *      true distance d(s,v) = d'(s,v) - h(s) + h(v).
 *
 * Events are the standard ones. Phase 1 shows the potentials as distances
 * (update_distance, starting at 0) with Bellman-Ford's relax_edge passes. In
 * phase 3 each source is one visit_node ... mark_visited pair, with an
 * update_distance per reachable node carrying the TRUE distance. Dijkstra's
 * own steps are not repeated for every source (Dijkstra has its own
 * visualization), so on the canvas "visited" simply means "sources finished
 * so far". The distances map keeps the previous source's values for nodes the
 * current source cannot reach.
 *
 * finish.result is { nodeIds, distances, potentials, negativeCycle }:
 * distances[i][j] is the shortest distance from nodeIds[i] to nodeIds[j]
 * (null = no path), the same shape Floyd-Warshall reports. With a negative
 * cycle, distances and potentials are null.
 *
 * Undirected graphs treat every edge as two directed edges, so a negative
 * undirected edge is a negative 2-cycle (as in Bellman-Ford). Ties in
 * Dijkstra are broken by node order, so runs are deterministic.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { MinHeap } from './priorityQueue'

interface DirectedEdge {
  edgeId: string
  source: string
  target: string
  weight: number
}

interface HeapEntry {
  nodeId: string
  distance: number
  nodeOrder: number
}

export const johnsonAlgorithm: Algorithm = {
  id: 'johnson',
  name: "Johnson's Algorithm",
  category: 'all-pairs',
  requirements: { weighted: true },

  run(graph) {
    const nodeIds = graph.nodes.map((n) => n.id)
    const nodeOrder = new Map(nodeIds.map((id, i) => [id, i]))

    const edges: DirectedEdge[] = []
    for (const e of graph.edges) {
      const weight = graph.weighted ? (e.weight ?? 1) : 1 // hidden weights on an unweighted graph are ignored
      edges.push({ edgeId: e.id, source: e.source, target: e.target, weight })
      if (!graph.directed && e.source !== e.target) {
        edges.push({ edgeId: e.id, source: e.target, target: e.source, weight })
      }
    }

    const events: AlgorithmEvent[] = []

    // Phase 1: potentials, by Bellman-Ford from an imaginary source (every node starts at 0).
    const h = new Map<string, number>()
    for (const id of nodeIds) {
      h.set(id, 0)
      events.push({ type: 'update_distance', nodeId: id, distance: 0, previousDistance: null })
    }
    const potential = (id: string) => h.get(id) ?? 0
    const examine = (edge: DirectedEdge) => {
      events.push({
        type: 'relax_edge',
        edgeId: edge.edgeId,
        source: edge.source,
        target: edge.target,
        ...(graph.weighted ? { weight: edge.weight } : {}),
      })
    }
    const improvement = (edge: DirectedEdge): number | null => {
      const candidate = potential(edge.source) + edge.weight
      return candidate < potential(edge.target) ? candidate : null
    }

    let stable = false
    for (let pass = 1; pass <= nodeIds.length - 1 && !stable; pass++) {
      let changed = false
      for (const edge of edges) {
        examine(edge)
        const candidate = improvement(edge)
        if (candidate === null) continue
        events.push({
          type: 'update_distance',
          nodeId: edge.target,
          distance: candidate,
          previousDistance: potential(edge.target),
          viaNodeId: edge.source,
        })
        h.set(edge.target, candidate)
        changed = true
      }
      stable = !changed
    }
    if (!stable) {
      for (const edge of edges) {
        examine(edge)
        if (improvement(edge) !== null) {
          events.push({ type: 'negative_cycle_detected', edgeId: edge.edgeId })
          events.push({ type: 'finish', result: { nodeIds, distances: null, potentials: null, negativeCycle: true } })
          return events
        }
      }
    }

    // Phase 2: reweight every edge so none is negative (no events).
    const outgoing = new Map<string, { to: string; weight: number }[]>(nodeIds.map((id) => [id, []]))
    for (const edge of edges) {
      outgoing.get(edge.source)?.push({
        to: edge.target,
        weight: edge.weight + potential(edge.source) - potential(edge.target),
      })
    }

    // Phase 3: Dijkstra from every node on the reweighted edges, then undo the reweighting.
    const distances: (number | null)[][] = nodeIds.map(() => nodeIds.map(() => null))
    nodeIds.forEach((source, row) => {
      const dist = new Map<string, number>([[source, 0]])
      const previous = new Map<string, string | null>([[source, null]])
      const done = new Set<string>()
      const finalized: string[] = []
      const heap = new MinHeap<HeapEntry>((a, b) => a.distance - b.distance || a.nodeOrder - b.nodeOrder)
      heap.push({ nodeId: source, distance: 0, nodeOrder: nodeOrder.get(source) ?? 0 })

      for (let entry = heap.pop(); entry !== undefined; entry = heap.pop()) {
        const u = entry.nodeId
        if (done.has(u) || entry.distance > (dist.get(u) ?? Infinity)) continue // stale heap entry
        done.add(u)
        finalized.push(u)
        for (const nb of outgoing.get(u) ?? []) {
          if (done.has(nb.to)) continue
          const candidate = entry.distance + nb.weight
          const known = dist.get(nb.to)
          if (known !== undefined && candidate >= known) continue
          dist.set(nb.to, candidate)
          previous.set(nb.to, u)
          heap.push({ nodeId: nb.to, distance: candidate, nodeOrder: nodeOrder.get(nb.to) ?? 0 })
        }
      }

      events.push({ type: 'visit_node', nodeId: source })
      for (const v of finalized) {
        const trueDistance = (dist.get(v) ?? 0) - potential(source) + potential(v) + 0 // + 0 turns a -0 into 0
        distances[row][nodeOrder.get(v) ?? 0] = trueDistance
        const via = previous.get(v)
        events.push({
          type: 'update_distance',
          nodeId: v,
          distance: trueDistance,
          previousDistance: null,
          ...(via === null || via === undefined ? {} : { viaNodeId: via }),
        })
      }
      events.push({ type: 'mark_visited', nodeId: source })
    })

    const potentials: Record<string, number> = {}
    for (const id of nodeIds) potentials[id] = potential(id)
    events.push({ type: 'finish', result: { nodeIds, distances, potentials, negativeCycle: false } })
    return events
  },
}

/**
 * Greedy graph coloring, Welsh-Powell order (v2, Day 11): give adjacent nodes
 * different colors using as few colors as the method happens to need.
 *
 * Visit the nodes from the most connected to the least (ties in graph order)
 * and give each the smallest color number that none of its already-colored
 * neighbors has. It is fast (linear in the edges) and never needs more than
 * max-degree + 1 colors, but it is NOT always optimal: a bad visiting order can
 * waste colors, which is exactly what the exact algorithm fixes.
 *
 * The graph is treated as a simple undirected graph: direction and weights are
 * ignored and parallel edges count once. A node with an edge to itself makes a
 * proper coloring impossible; the run then only reports why (finish.reason).
 *
 * Events: visit_node for the node being colored, relax_edge for each edge to a
 * neighbor that already has a color (those are the colors it must avoid),
 * color_node for the choice, mark_visited when done. finish.result is
 * { found, colorCount, colors, order } with colors numbered from 1.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { buildColoringGraph, pairKey, selfLoopReason } from './coloringGraph'

export const greedyColoringAlgorithm: Algorithm = {
  id: 'greedy-coloring',
  name: 'Greedy Coloring (Welsh-Powell)',
  category: 'coloring',
  requirements: {},

  run(graph) {
    const g = buildColoringGraph(graph)
    const events: AlgorithmEvent[] = []

    if (g.selfLoopNode !== null) {
      events.push({
        type: 'finish',
        result: { found: false, colorCount: null, colors: null, order: null, reason: selfLoopReason(g.selfLoopNode) },
      })
      return events
    }

    const n = g.nodeIds.length
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => g.neighbors[b].length - g.neighbors[a].length || a - b)
    const color = new Array<number>(n).fill(0)

    for (const i of order) {
      const id = g.nodeIds[i]
      events.push({ type: 'visit_node', nodeId: id })
      const taken = new Set<number>()
      for (const j of g.neighbors[i]) {
        if (color[j] === 0) continue
        taken.add(color[j])
        events.push({ type: 'relax_edge', edgeId: g.edgeBetween.get(pairKey(i, j)) ?? '', source: id, target: g.nodeIds[j] })
      }
      let chosen = 1
      while (taken.has(chosen)) chosen++
      color[i] = chosen
      events.push({ type: 'color_node', nodeId: id, color: chosen, previousColor: null })
      events.push({ type: 'mark_visited', nodeId: id })
    }

    const colors: Record<string, number> = {}
    g.nodeIds.forEach((id, i) => {
      colors[id] = color[i]
    })
    events.push({
      type: 'finish',
      result: { found: true, colorCount: Math.max(0, ...color), colors, order: order.map((i) => g.nodeIds[i]) },
    })
    return events
  },
}

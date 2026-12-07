/**
 * Held-Karp: the exact traveling-salesman tour (v2, Day 15). Find the cheapest
 * cycle that leaves a start node, visits every other node exactly once, and
 * comes back, using only the graph's own edges. If the edges do not form such a
 * cycle the run says so instead of inventing one.
 *
 * Trying every ordering takes (n - 1)! steps. Held-Karp gets that down to about
 * n^2 * 2^n by remembering, for every subset S of the other nodes and every node
 * j in S, the cheapest route that starts at the start node, visits exactly S and
 * ends at j. A route through S ending at j is a route through S without j, ending
 * at some i, plus the edge i -> j, so the table is filled one subset size at a
 * time. The answer is the best entry for the full set plus the edge back to the
 * start. The work still doubles with every node, so the search refuses graphs of
 * more than 16 nodes (the table would be enormous); the scale warning says so
 * before the run.
 *
 * Costs: a directed edge is usable in its own direction only, an undirected edge
 * both ways, parallel edges use the cheapest, self-loops are ignored, and an
 * unweighted graph counts every edge as 1. Negative weights are fine: the table
 * never relaxes an edge repeatedly. options.startNodeId picks the start (the
 * cost of the best tour does not depend on it), otherwise the first node.
 * One node is a tour of cost 0 with no edges; two nodes go and come back, so
 * both directions must exist (an undirected edge serves both and counts twice).
 *
 * Events: the table is far too big to narrate cell by cell, so one subset_layer
 * event reports each layer (each subset size) as a whole; then, when a tour
 * exists, one trail_edge event per step of the tour in order (the same event
 * the Euler trails use, so the tour is drawn and numbered on the canvas).
 * finish.result is { found, cost, tour, edgeIds, start, states }: tour lists the
 * nodes from the start back to the start, edgeIds the edge of each step, and
 * states how many table entries were filled; or found: false with a reason.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'

const MAX_NODES = 16

function popcount(mask: number): number {
  let count = 0
  for (let rest = mask; rest > 0; rest &= rest - 1) count++
  return count
}

export const heldKarpAlgorithm: Algorithm = {
  id: 'held-karp',
  name: 'Held-Karp (Exact TSP)',
  category: 'tour',
  requirements: {},

  run(graph, options = {}) {
    const ids = graph.nodes.map((node) => node.id)
    const n = ids.length
    const events: AlgorithmEvent[] = []
    const fail = (reason: string, states = 0): AlgorithmEvent[] => {
      events.push({ type: 'finish', result: { found: false, cost: null, tour: null, edgeIds: null, start: null, states, reason } })
      return events
    }

    if (n === 0) {
      events.push({ type: 'finish', result: { found: true, cost: 0, tour: [], edgeIds: [], start: null, states: 0 } })
      return events
    }
    if (n > MAX_NODES) {
      return fail(`the graph has ${n} nodes, more than the ${MAX_NODES} this exact search accepts (its work doubles with every node)`)
    }

    const index = new Map(ids.map((id, i) => [id, i]))
    const start = options.startNodeId !== undefined ? (index.get(options.startNodeId) ?? 0) : 0

    // The cheapest edge from each node to each other node.
    const cost: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(Infinity))
    const via: string[][] = Array.from({ length: n }, () => new Array<string>(n).fill(''))
    const offer = (from: number, to: number, weight: number, edgeId: string) => {
      if (weight < cost[from][to]) {
        cost[from][to] = weight
        via[from][to] = edgeId
      }
    }
    for (const edge of graph.edges) {
      const a = index.get(edge.source)
      const b = index.get(edge.target)
      if (a === undefined || b === undefined || a === b) continue // unknown ends and self-loops never help a tour
      const weight = graph.weighted ? (edge.weight ?? 1) : 1
      offer(a, b, weight, edge.id)
      if (!graph.directed) offer(b, a, weight, edge.id)
    }

    if (n === 1) {
      events.push({ type: 'finish', result: { found: true, cost: 0, tour: [ids[0]], edgeIds: [], start: ids[0], states: 0 } })
      return events
    }

    const others = ids.map((_, i) => i).filter((i) => i !== start)
    const m = others.length
    const edgeCost = (i: number, j: number) => cost[others[i]][others[j]]
    const table = new Float64Array((1 << m) * m).fill(Infinity) // table[mask * m + j]: cheapest route through the subset `mask`, ending at others[j]
    const before = new Int8Array((1 << m) * m).fill(-1) // the node visited just before j on that route (-1: straight from the start)

    const layers: number[][] = Array.from({ length: m + 1 }, () => [])
    for (let mask = 1; mask < 1 << m; mask++) layers[popcount(mask)].push(mask)

    for (let size = 1; size <= m; size++) {
      let cheapest = Infinity
      for (const mask of layers[size]) {
        for (let j = 0; j < m; j++) {
          if (!((mask >> j) & 1)) continue
          let best = Infinity
          let from = -1
          if (size === 1) {
            best = cost[start][others[j]]
          } else {
            const rest = mask ^ (1 << j)
            for (let i = 0; i < m; i++) {
              if (!((rest >> i) & 1)) continue
              const candidate = table[rest * m + i] + edgeCost(i, j)
              if (candidate < best) {
                best = candidate
                from = i
              }
            }
          }
          table[mask * m + j] = best
          before[mask * m + j] = best < Infinity ? from : -1
          if (best < cheapest) cheapest = best
        }
      }
      events.push({ type: 'subset_layer', size, of: m, subsets: layers[size].length, cheapest: cheapest < Infinity ? cheapest : null })
    }

    const states = m * 2 ** (m - 1)
    const full = (1 << m) - 1
    let total = Infinity
    let last = -1
    for (let j = 0; j < m; j++) {
      const candidate = table[full * m + j] + cost[others[j]][start]
      if (candidate < total) {
        total = candidate
        last = j
      }
    }
    if (last === -1) return fail('no tour exists: the edges do not form a cycle that visits every node exactly once', states)

    const order: number[] = []
    for (let mask = full, j = last; j !== -1; ) {
      order.push(j)
      const previous = before[mask * m + j]
      mask ^= 1 << j
      j = previous
    }
    order.reverse()
    const tour = [start, ...order.map((j) => others[j]), start]
    const edgeIds = tour.slice(1).map((to, step) => via[tour[step]][to])
    edgeIds.forEach((edgeId, step) => {
      events.push({ type: 'trail_edge', edgeId, source: ids[tour[step]], target: ids[tour[step + 1]], position: step + 1, length: n })
    })
    events.push({
      type: 'finish',
      result: { found: true, cost: total, tour: tour.map((i) => ids[i]), edgeIds, start: ids[start], states },
    })
    return events
  },
}

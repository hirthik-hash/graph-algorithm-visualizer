import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent, SubsetLayerEvent, TrailEdgeEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { heldKarpAlgorithm } from './heldKarp'

type EdgeSpec = [string, string, number?]

function graphOf(ids: string[], edges: EdgeSpec[], directed = false, weighted = true): Graph {
  return {
    ...createGraph({ directed, weighted }),
    nodes: ids.map((id) => ({ id })),
    edges: edges.map(([source, target, weight], i) => ({ id: `e${i + 1}`, source, target, weight })),
  }
}

interface TourResult {
  found: boolean
  cost: number | null
  tour: string[] | null
  edgeIds: string[] | null
  start: string | null
  states: number
  reason?: string
}
function result(events: AlgorithmEvent[]): TourResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as TourResult
}
const layers = (events: AlgorithmEvent[]) => events.filter((e): e is SubsetLayerEvent => e.type === 'subset_layer')
const steps = (events: AlgorithmEvent[]) => events.filter((e): e is TrailEdgeEvent => e.type === 'trail_edge')

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return Math.floor(s / 65536) % n // the high bits: the low bits of this generator repeat in very short cycles
  }
}

/** The cheapest single edge from a to b under the rules the algorithm documents, or Infinity. */
function cheapest(g: Graph, a: string, b: string): number {
  let best = Infinity
  for (const e of g.edges) {
    if (e.source === e.target) continue
    const forward = e.source === a && e.target === b
    const backward = !g.directed && e.source === b && e.target === a
    if (forward || backward) best = Math.min(best, g.weighted ? (e.weight ?? 1) : 1)
  }
  return best
}

/** Independent reference: try every ordering of the other nodes and keep the cheapest cycle. */
function bruteForce(g: Graph): number | null {
  const ids = g.nodes.map((n) => n.id)
  if (ids.length < 2) return 0
  const [start, ...rest] = ids
  let best = Infinity
  const walk = (at: string, left: string[], sum: number) => {
    if (sum >= Infinity) return
    if (left.length === 0) {
      best = Math.min(best, sum + cheapest(g, at, start))
      return
    }
    left.forEach((next, i) => walk(next, [...left.slice(0, i), ...left.slice(i + 1)], sum + cheapest(g, at, next)))
  }
  walk(start, rest, 0)
  return best < Infinity ? best : null
}

/** The reported tour must be a real cycle: from the start, every node once, back to the start, each step along the edge named, summing to the cost. */
function checkTour(g: Graph, r: TourResult): void {
  const tour = r.tour ?? []
  const edgeIds = r.edgeIds ?? []
  expect(tour).toHaveLength(g.nodes.length + 1)
  expect(tour[0]).toBe(tour[tour.length - 1])
  expect(new Set(tour.slice(0, -1)).size).toBe(g.nodes.length)
  expect(edgeIds).toHaveLength(g.nodes.length)
  let sum = 0
  edgeIds.forEach((edgeId, step) => {
    const edge = g.edges.find((e) => e.id === edgeId)
    if (edge === undefined) throw new Error(`unknown edge ${edgeId}`)
    const [from, to] = [tour[step], tour[step + 1]]
    const forward = edge.source === from && edge.target === to
    const backward = !g.directed && edge.source === to && edge.target === from
    expect(forward || backward).toBe(true)
    sum += g.weighted ? (edge.weight ?? 1) : 1
  })
  expect(sum).toBeCloseTo(r.cost ?? NaN, 9)
}

/** A random graph on `size` nodes where each possible edge is present with probability p/100; weights may be negative. */
function randomGraph(rand: (n: number) => number, size: number, directed: boolean, p: number, allowNegative: boolean): Graph {
  const ids = Array.from({ length: size }, (_, i) => `n${i}`)
  const edges: EdgeSpec[] = []
  for (let i = 0; i < size; i++) {
    for (let j = directed ? 0 : i + 1; j < size; j++) {
      if (i !== j && rand(100) < p) edges.push([ids[i], ids[j], allowNegative ? rand(25) - 4 : 1 + rand(20)])
    }
  }
  return graphOf(ids, edges, directed)
}

describe('Held-Karp exact TSP', () => {
  it('emits the exact documented events: one report per subset size, then the tour step by step', () => {
    const g = graphOf(['A', 'B', 'C'], [['A', 'B', 1], ['B', 'C', 2], ['C', 'A', 3]])
    expect(heldKarpAlgorithm.run(g)).toEqual([
      { type: 'subset_layer', size: 1, of: 2, subsets: 2, cheapest: 1 }, // A->B costs 1, A->C costs 3
      { type: 'subset_layer', size: 2, of: 2, subsets: 1, cheapest: 3 }, // A->B->C costs 3, A->C->B costs 5
      // both ways round cost 6; the tie goes to the lower-numbered last node, so the tour runs A, C, B, A
      { type: 'trail_edge', edgeId: 'e3', source: 'A', target: 'C', position: 1, length: 3 },
      { type: 'trail_edge', edgeId: 'e2', source: 'C', target: 'B', position: 2, length: 3 },
      { type: 'trail_edge', edgeId: 'e1', source: 'B', target: 'A', position: 3, length: 3 },
      { type: 'finish', result: { found: true, cost: 6, tour: ['A', 'C', 'B', 'A'], edgeIds: ['e3', 'e2', 'e1'], start: 'A', states: 4 } },
    ])
  })

  it('solves the classic four-city example: the best tour costs 80', () => {
    const g = graphOf(['A', 'B', 'C', 'D'], [['A', 'B', 10], ['A', 'C', 15], ['A', 'D', 20], ['B', 'C', 35], ['B', 'D', 25], ['C', 'D', 30]])
    const r = result(heldKarpAlgorithm.run(g))
    expect(r.cost).toBe(80) // A-B-D-C-A: 10 + 25 + 30 + 15, or the same round the other way
    checkTour(g, r)
    expect(bruteForce(g)).toBe(80)
  })

  it('agrees with trying every ordering on many random undirected graphs, with positive and negative weights and missing edges', () => {
    const rand = seededRandom(9001)
    let sawTour = false
    let sawNone = false
    for (let trial = 0; trial < 80; trial++) {
      const g = randomGraph(rand, 3 + rand(5), false, 40 + rand(60), trial % 2 === 0)
      const r = result(heldKarpAlgorithm.run(g))
      const expected = bruteForce(g)
      expect(r.found).toBe(expected !== null)
      if (r.found) {
        sawTour = true
        expect(r.cost).toBeCloseTo(expected ?? NaN, 9)
        checkTour(g, r)
      } else {
        sawNone = true
      }
    }
    expect(sawTour && sawNone).toBe(true) // the sample covered both outcomes
  })

  it('agrees with trying every ordering on many random directed graphs, where going one way can cost more than the other', () => {
    const rand = seededRandom(9102)
    let sawTour = false
    let sawNone = false
    for (let trial = 0; trial < 80; trial++) {
      const g = randomGraph(rand, 3 + rand(5), true, 45 + rand(55), trial % 2 === 0)
      const r = result(heldKarpAlgorithm.run(g))
      const expected = bruteForce(g)
      expect(r.found).toBe(expected !== null)
      if (r.found) {
        sawTour = true
        expect(r.cost).toBeCloseTo(expected ?? NaN, 9)
        checkTour(g, r)
      } else {
        sawNone = true
      }
    }
    expect(sawTour && sawNone).toBe(true)
  })

  it('respects direction: a one-way cycle works in its own direction only, and an asymmetric pair of costs picks the cheaper way round', () => {
    const oneWay = graphOf(['A', 'B', 'C'], [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1]], true)
    const r = result(heldKarpAlgorithm.run(oneWay))
    expect(r).toMatchObject({ found: true, cost: 3, tour: ['A', 'B', 'C', 'A'] })
    const wrongWay = graphOf(['A', 'B', 'C'], [['A', 'B', 1], ['B', 'C', 1], ['A', 'C', 1]], true) // C can never get back to A
    expect(result(heldKarpAlgorithm.run(wrongWay)).found).toBe(false)
    const asymmetric = graphOf(['A', 'B', 'C'], [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1], ['B', 'A', 9], ['C', 'B', 9], ['A', 'C', 9]], true)
    expect(result(heldKarpAlgorithm.run(asymmetric))).toMatchObject({ cost: 3, tour: ['A', 'B', 'C', 'A'] }) // the cheap direction, not 27
  })

  it('counts every edge as 1 when the graph is unweighted: a Hamiltonian cycle costs the number of nodes, and a path has no tour', () => {
    const cycle = graphOf(['A', 'B', 'C', 'D', 'E'], [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'A']], false, false)
    const r = result(heldKarpAlgorithm.run(cycle))
    expect(r.cost).toBe(5)
    checkTour(cycle, r)
    const path = graphOf(['A', 'B', 'C', 'D'], [['A', 'B'], ['B', 'C'], ['C', 'D']], false, false)
    expect(result(heldKarpAlgorithm.run(path)).found).toBe(false)
  })

  it('says why there is no tour, after reporting every layer (the last one has no reachable route)', () => {
    const path = graphOf(['A', 'B', 'C'], [['A', 'B', 1], ['B', 'C', 1]])
    const events = heldKarpAlgorithm.run(path)
    expect(steps(events)).toHaveLength(0)
    expect(result(events)).toMatchObject({
      found: false,
      cost: null,
      tour: null,
      edgeIds: null,
      reason: 'no tour exists: the edges do not form a cycle that visits every node exactly once',
    })
    expect(layers(events).map((l) => l.cheapest)).toEqual([1, 2]) // routes exist, but none can close the loop
    const stuck = heldKarpAlgorithm.run(graphOf(['A', 'B', 'C'], [['A', 'B', 1]]))
    expect(layers(stuck).map((l) => l.cheapest)).toEqual([1, null]) // C cannot be reached at all
  })

  it('starts the tour at the chosen node, at the same total cost, and falls back to the first node for an unknown start', () => {
    const g = graphOf(['A', 'B', 'C', 'D'], [['A', 'B', 10], ['A', 'C', 15], ['A', 'D', 20], ['B', 'C', 35], ['B', 'D', 25], ['C', 'D', 30]])
    for (const start of ['A', 'B', 'C', 'D']) {
      const r = result(heldKarpAlgorithm.run(g, { startNodeId: start }))
      expect(r.start).toBe(start)
      expect(r.tour?.[0]).toBe(start)
      expect(r.cost).toBe(80)
      checkTour(g, r)
    }
    expect(result(heldKarpAlgorithm.run(g, { startNodeId: 'nope' })).start).toBe('A')
  })

  it('uses the cheapest of several parallel edges, and ignores self-loops', () => {
    const g = graphOf(['A', 'B', 'C'], [['A', 'B', 7], ['A', 'B', 2], ['B', 'C', 3], ['C', 'A', 4], ['A', 'A', -100], ['B', 'B', -100]])
    const r = result(heldKarpAlgorithm.run(g))
    expect(r.cost).toBe(9) // 2 + 3 + 4: the cheap A-B edge (e2), and the cheap self-loops are never used
    expect(r.edgeIds).not.toContain('e1')
    expect(r.edgeIds).not.toContain('e5')
    expect(r.edgeIds).not.toContain('e6')
    checkTour(g, r)
    // and the other way round: the cheap parallel edge listed FIRST must win just as well (a "last edge wins" rule would pick e2 here)
    const cheapFirst = graphOf(['A', 'B', 'C'], [['A', 'B', 2], ['A', 'B', 7], ['B', 'C', 3], ['C', 'A', 4]])
    const second = result(heldKarpAlgorithm.run(cheapFirst))
    expect(second.cost).toBe(9)
    expect(second.edgeIds).toContain('e1')
    expect(second.edgeIds).not.toContain('e2')
  })

  it('handles no nodes, one node, and two nodes (which go and come back)', () => {
    expect(heldKarpAlgorithm.run(graphOf([], []))).toEqual([
      { type: 'finish', result: { found: true, cost: 0, tour: [], edgeIds: [], start: null, states: 0 } },
    ])
    expect(heldKarpAlgorithm.run(graphOf(['A'], []))).toEqual([
      { type: 'finish', result: { found: true, cost: 0, tour: ['A'], edgeIds: [], start: 'A', states: 0 } },
    ])
    const undirected = result(heldKarpAlgorithm.run(graphOf(['A', 'B'], [['A', 'B', 4]])))
    expect(undirected).toMatchObject({ found: true, cost: 8, tour: ['A', 'B', 'A'], edgeIds: ['e1', 'e1'] }) // the one edge, there and back
    const both = result(heldKarpAlgorithm.run(graphOf(['A', 'B'], [['A', 'B', 4], ['B', 'A', 1]], true)))
    expect(both).toMatchObject({ found: true, cost: 5, edgeIds: ['e1', 'e2'] })
    expect(result(heldKarpAlgorithm.run(graphOf(['A', 'B'], [['A', 'B', 4]], true))).found).toBe(false) // no way back
  })

  it('reports each layer once and in order, then numbers the tour steps 1..n along the tour', () => {
    const rand = seededRandom(9203)
    let checked = 0
    for (let trial = 0; trial < 60 && checked < 15; trial++) {
      const g = randomGraph(rand, 4 + rand(4), false, 90, false)
      const events = heldKarpAlgorithm.run(g)
      const r = result(events)
      if (!r.found) continue
      checked++
      const m = g.nodes.length - 1
      const choose = (k: number) => Array.from({ length: k }, (_, i) => (m - i) / (i + 1)).reduce((a, b) => a * b, 1)
      layers(events).forEach((layer, i) => {
        expect(layer).toMatchObject({ size: i + 1, of: m })
        expect(layer.subsets).toBe(Math.round(choose(i + 1))) // C(m, size) combinations
      })
      expect(layers(events)).toHaveLength(m)
      const ss = steps(events)
      expect(ss.map((s) => s.position)).toEqual(g.nodes.map((_, i) => i + 1))
      ss.forEach((s, i) => {
        expect(s.length).toBe(g.nodes.length)
        expect(s.source).toBe(r.tour?.[i])
        expect(s.target).toBe(r.tour?.[i + 1])
        expect(s.edgeId).toBe(r.edgeIds?.[i])
      })
      expect(r.states).toBe(m * 2 ** (m - 1))
    }
    expect(checked).toBeGreaterThanOrEqual(8)
  })

  it('refuses more than 16 nodes with a clear reason and does no work, and still finishes a 16-node graph quickly', () => {
    const tooBig = heldKarpAlgorithm.run(graphOf(Array.from({ length: 17 }, (_, i) => `n${i}`), []))
    expect(tooBig).toHaveLength(1)
    expect(result(tooBig).reason).toBe('the graph has 17 nodes, more than the 16 this exact search accepts (its work doubles with every node)')

    // a ring of cost-1 edges inside a complete graph of cost-50 edges: the ring is the only best tour
    const n = 16
    const ids = Array.from({ length: n }, (_, i) => `v${i}`)
    const edges: EdgeSpec[] = []
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) edges.push([ids[i], ids[j], j - i === 1 || (i === 0 && j === n - 1) ? 1 : 50])
    const g = graphOf(ids, edges)
    const started = Date.now()
    const r = result(heldKarpAlgorithm.run(g))
    expect(Date.now() - started).toBeLessThan(5000)
    expect(r.cost).toBe(16)
    checkTour(g, r)
    expect(r.edgeIds?.every((id) => (edges[Number(id.slice(1)) - 1][2] ?? 0) === 1)).toBe(true) // only ring edges
    expect(r.states).toBe(15 * 2 ** 14)
  })

  it('needs nothing from the graph: it runs on directed and undirected graphs, weighted or not', () => {
    expect(heldKarpAlgorithm.requirements).toEqual({})
    expect(heldKarpAlgorithm.category).toBe('tour')
    expect(checkRequirements(heldKarpAlgorithm, graphOf(['A'], []))).toEqual([])
    expect(checkRequirements(heldKarpAlgorithm, graphOf(['A'], [], true, false))).toEqual([])
  })
})

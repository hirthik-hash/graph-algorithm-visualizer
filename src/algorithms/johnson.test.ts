import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { bellmanFordAlgorithm } from './bellmanFord'
import { floydWarshallAlgorithm } from './floydWarshall'
import { johnsonAlgorithm } from './johnson'

function weightedGraph(nodeIds: string[], edges: [string, string, number][], directed = true): Graph {
  return {
    ...createGraph({ directed, weighted: true }),
    nodes: nodeIds.map((id) => ({ id })),
    edges: edges.map(([source, target, weight], i) => ({ id: `e${i + 1}`, source, target, weight })),
  }
}

const run = (g: Graph) => johnsonAlgorithm.run(g)

interface Result {
  nodeIds: string[]
  distances: (number | null)[][] | null
  potentials: Record<string, number> | null
  negativeCycle: boolean
}
function result(events: AlgorithmEvent[]): Result {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as Result
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s % n
  }
}

/** Random graph with arbitrary weights in -2..6, so negative edges and negative cycles both happen. */
function randomGraph(rand: (n: number) => number, nodeCount: number, edgeCount: number, directed: boolean): Graph {
  const ids = Array.from({ length: nodeCount }, (_, i) => `n${i}`)
  const edges: [string, string, number][] = Array.from({ length: edgeCount }, () => [`n${rand(nodeCount)}`, `n${rand(nodeCount)}`, rand(9) - 2])
  return weightedGraph(ids, edges, directed)
}

/**
 * Directed graph with negative edges but NO negative cycle: every weight is
 * base + p(u) - p(v) with base >= 0, so any cycle sums to its (non-negative) bases.
 */
function negativeEdgesNoCycle(rand: (n: number) => number, nodeCount: number, edgeCount: number): Graph {
  const ids = Array.from({ length: nodeCount }, (_, i) => `n${i}`)
  const p = ids.map(() => rand(7))
  const edges: [string, string, number][] = Array.from({ length: edgeCount }, () => {
    const u = rand(nodeCount)
    const v = rand(nodeCount)
    return [ids[u], ids[v], rand(6) + p[u] - p[v]]
  })
  return weightedGraph(ids, edges, true)
}

describe("Johnson's all-pairs shortest paths", () => {
  it('emits the exact documented events: potentials first, then one Dijkstra summary per source', () => {
    const g = weightedGraph(['A', 'B', 'C'], [
      ['A', 'B', 4], // e1
      ['B', 'C', -2], // e2: the negative edge
      ['A', 'C', 3], // e3
    ])
    expect(run(g)).toEqual([
      // Phase 1: every node starts at potential 0 (the imaginary source), then Bellman-Ford passes.
      { type: 'update_distance', nodeId: 'A', distance: 0, previousDistance: null },
      { type: 'update_distance', nodeId: 'B', distance: 0, previousDistance: null },
      { type: 'update_distance', nodeId: 'C', distance: 0, previousDistance: null },
      { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B', weight: 4 },
      { type: 'relax_edge', edgeId: 'e2', source: 'B', target: 'C', weight: -2 },
      { type: 'update_distance', nodeId: 'C', distance: -2, previousDistance: 0, viaNodeId: 'B' }, // potential of C drops to -2
      { type: 'relax_edge', edgeId: 'e3', source: 'A', target: 'C', weight: 3 },
      { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B', weight: 4 }, // second pass: nothing changes, so it stops
      { type: 'relax_edge', edgeId: 'e2', source: 'B', target: 'C', weight: -2 },
      { type: 'relax_edge', edgeId: 'e3', source: 'A', target: 'C', weight: 3 },
      // Phase 3: one source at a time, with TRUE distances (reweighting already undone).
      { type: 'visit_node', nodeId: 'A' },
      { type: 'update_distance', nodeId: 'A', distance: 0, previousDistance: null },
      { type: 'update_distance', nodeId: 'B', distance: 4, previousDistance: null, viaNodeId: 'A' },
      { type: 'update_distance', nodeId: 'C', distance: 2, previousDistance: null, viaNodeId: 'B' }, // A -> B -> C beats the direct edge (3)
      { type: 'mark_visited', nodeId: 'A' },
      { type: 'visit_node', nodeId: 'B' },
      { type: 'update_distance', nodeId: 'B', distance: 0, previousDistance: null },
      { type: 'update_distance', nodeId: 'C', distance: -2, previousDistance: null, viaNodeId: 'B' },
      { type: 'mark_visited', nodeId: 'B' },
      { type: 'visit_node', nodeId: 'C' },
      { type: 'update_distance', nodeId: 'C', distance: 0, previousDistance: null },
      { type: 'mark_visited', nodeId: 'C' },
      {
        type: 'finish',
        result: {
          nodeIds: ['A', 'B', 'C'],
          distances: [
            [0, 4, 2],
            [null, 0, -2],
            [null, null, 0],
          ],
          potentials: { A: 0, B: 0, C: -2 },
          negativeCycle: false,
        },
      },
    ])
  })

  it("gives Floyd-Warshall's answer, and the same negative-cycle verdict, on many random directed graphs", () => {
    const rand = seededRandom(1111)
    let sawCycle = false
    let sawClean = false
    for (let trial = 0; trial < 80; trial++) {
      const g = randomGraph(rand, 8, 4 + rand(12), true)
      const mine = result(run(g))
      const reference = floydWarshallAlgorithm.run(g)
      const theirs = reference[reference.length - 1]
      if (theirs.type !== 'finish') throw new Error('no finish')
      const expected = theirs.result as unknown as { distances: (number | null)[][]; negativeCycle: boolean }
      expect(mine.negativeCycle).toBe(expected.negativeCycle)
      if (expected.negativeCycle) {
        sawCycle = true
        expect(mine.distances).toBeNull()
      } else {
        sawClean = true
        expect(mine.distances).toEqual(expected.distances)
      }
    }
    expect(sawCycle && sawClean).toBe(true) // the sample covered both outcomes
  })

  it("gives Floyd-Warshall's answer on many random undirected graphs (a negative edge there is a negative 2-cycle)", () => {
    const rand = seededRandom(2222)
    let sawCycle = false
    let sawClean = false
    for (let trial = 0; trial < 60; trial++) {
      const ids = Array.from({ length: 8 }, (_, i) => `n${i}`)
      const edges: [string, string, number][] = Array.from({ length: 4 + rand(10) }, () => [`n${rand(8)}`, `n${rand(8)}`, rand(12) - 1]) // weights -1..10: an occasional negative edge
      const g = weightedGraph(ids, edges, false)
      const mine = result(run(g))
      const reference = floydWarshallAlgorithm.run(g)
      const theirs = reference[reference.length - 1]
      if (theirs.type !== 'finish') throw new Error('no finish')
      const expected = theirs.result as unknown as { distances: (number | null)[][]; negativeCycle: boolean }
      expect(mine.negativeCycle).toBe(expected.negativeCycle)
      if (expected.negativeCycle) sawCycle = true
      else {
        sawClean = true
        expect(mine.distances).toEqual(expected.distances)
      }
    }
    expect(sawCycle && sawClean).toBe(true)
  })

  it('agrees with Bellman-Ford run from every source, on graphs with negative edges but no negative cycle', () => {
    const rand = seededRandom(3333)
    let sawNegativeEdge = false
    for (let trial = 0; trial < 40; trial++) {
      const g = negativeEdgesNoCycle(rand, 8, 5 + rand(12))
      if (g.edges.some((e) => (e.weight ?? 0) < 0)) sawNegativeEdge = true
      const mine = result(run(g))
      expect(mine.negativeCycle).toBe(false)
      g.nodes.forEach((source, row) => {
        const bf = bellmanFordAlgorithm.run(g, { startNodeId: source.id })
        const last = bf[bf.length - 1]
        if (last.type !== 'finish') throw new Error('no finish')
        const bfDistances = (last.result as unknown as { distances: Record<string, number | null> }).distances
        g.nodes.forEach((target, col) => {
          expect(mine.distances?.[row][col]).toBe(bfDistances[target.id])
        })
      })
    }
    expect(sawNegativeEdge).toBe(true)
  })

  it('the potentials make every reweighted edge non-negative (the heart of the algorithm)', () => {
    const rand = seededRandom(4444)
    for (let trial = 0; trial < 40; trial++) {
      const g = negativeEdgesNoCycle(rand, 8, 5 + rand(12))
      const h = result(run(g)).potentials
      expect(h).not.toBeNull()
      for (const e of g.edges) {
        expect((e.weight ?? 0) + (h?.[e.source] ?? 0) - (h?.[e.target] ?? 0)).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('stops at the negative cycle: reports it, emits no per-source events, and gives no distances', () => {
    const g = weightedGraph(['A', 'B', 'C'], [
      ['A', 'B', 1],
      ['B', 'C', -3],
      ['C', 'A', 1], // the cycle A -> B -> C -> A sums to -1
    ])
    const events = run(g)
    expect(events.some((e) => e.type === 'negative_cycle_detected')).toBe(true)
    expect(events.some((e) => e.type === 'visit_node')).toBe(false)
    expect(result(events)).toEqual({ nodeIds: ['A', 'B', 'C'], distances: null, potentials: null, negativeCycle: true })
  })

  it('treats a negative self-loop as a negative cycle, ignores a zero self-loop, and treats a negative undirected edge as a 2-cycle', () => {
    expect(result(run(weightedGraph(['A'], [['A', 'A', -1]]))).negativeCycle).toBe(true)
    const harmless = result(run(weightedGraph(['A', 'B'], [['A', 'A', 0], ['A', 'B', 2]])))
    expect(harmless.negativeCycle).toBe(false)
    expect(harmless.distances).toEqual([[0, 2], [null, 0]])
    expect(result(run(weightedGraph(['A', 'B'], [['A', 'B', -1]], false))).negativeCycle).toBe(true)
  })

  it('uses the cheapest of several parallel edges, including a negative one', () => {
    const g = weightedGraph(['A', 'B'], [
      ['A', 'B', 5],
      ['A', 'B', -2], // the cheaper parallel edge
      ['A', 'B', 3],
    ])
    expect(result(run(g)).distances).toEqual([[0, -2], [null, 0]])
  })

  it('reports null for unreachable pairs, and handles an empty graph and a single node', () => {
    const g = weightedGraph(['A', 'B', 'C'], [['A', 'B', 1]])
    expect(result(run(g)).distances).toEqual([[0, 1, null], [null, 0, null], [null, null, 0]])
    expect(result(run(weightedGraph([], []))).distances).toEqual([])
    expect(result(run(weightedGraph(['A'], []))).distances).toEqual([[0]])
  })

  it('processes each node as a source exactly once, in graph order, and marks it finished', () => {
    const rand = seededRandom(5555)
    const g = negativeEdgesNoCycle(rand, 8, 10)
    const events = run(g)
    const visited = events.flatMap((e) => (e.type === 'visit_node' ? [e.nodeId] : []))
    const finished = events.flatMap((e) => (e.type === 'mark_visited' ? [e.nodeId] : []))
    expect(visited).toEqual(g.nodes.map((n) => n.id))
    expect(finished).toEqual(visited)
  })

  it("matches Floyd-Warshall on a 100-node sparse graph", () => {
    const rand = seededRandom(6666)
    const g = negativeEdgesNoCycle(rand, 100, 250)
    const mine = result(run(g))
    const reference = floydWarshallAlgorithm.run(g)
    const theirs = reference[reference.length - 1]
    if (theirs.type !== 'finish') throw new Error('no finish')
    expect(mine.negativeCycle).toBe(false)
    expect(mine.distances).toEqual((theirs.result as unknown as { distances: (number | null)[][] }).distances)
  })

  it('requires a weighted graph and no start node', () => {
    expect(johnsonAlgorithm.requirements).toEqual({ weighted: true })
    expect(johnsonAlgorithm.category).toBe('all-pairs')
    expect(checkRequirements(johnsonAlgorithm, createGraph())).toEqual(['Requires a weighted graph.'])
  })
})

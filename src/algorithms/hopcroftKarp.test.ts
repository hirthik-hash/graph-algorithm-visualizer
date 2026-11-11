import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { edmondsKarpAlgorithm } from './edmondsKarp'
import { hopcroftKarpAlgorithm } from './hopcroftKarp'

/** Left nodes first, then right nodes, so the analyzer's colouring puts the left ids on the left. */
function bipartite(left: string[], right: string[], edges: [string, string][], options: { directed?: boolean; weighted?: boolean } = {}): Graph {
  return {
    ...createGraph(options),
    nodes: [...left, ...right].map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target, ...(options.weighted ? { weight: 7 } : {}) })),
  }
}

interface Pair {
  edgeId: string
  left: string
  right: string
}
interface MatchingResult {
  size: number
  matching: Pair[]
  phases: number
}
function result(events: AlgorithmEvent[]): MatchingResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as MatchingResult
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s % n
  }
}

/** Random bipartite graph with named sides; parallel edges happen by chance. */
function randomBipartite(rand: (n: number) => number, leftCount: number, rightCount: number, edgeCount: number) {
  const left = Array.from({ length: leftCount }, (_, i) => `L${i}`)
  const right = Array.from({ length: rightCount }, (_, i) => `R${i}`)
  const edges: [string, string][] = Array.from({ length: edgeCount }, () => [left[rand(leftCount)], right[rand(rightCount)]])
  return { left, right, edges, graph: bipartite(left, right, edges) }
}

/** Independent reference: try every way of matching each left node to an unused neighbour (or to nothing). */
function bruteForceMatching(left: string[], edges: [string, string][]): number {
  const neighbours = new Map<string, string[]>(left.map((l) => [l, []]))
  for (const [l, r] of edges) neighbours.get(l)?.push(r)
  const best = (index: number, used: Set<string>): number => {
    if (index === left.length) return 0
    let top = best(index + 1, used) // leave this left node unmatched
    for (const r of new Set(neighbours.get(left[index]))) {
      if (used.has(r)) continue
      used.add(r)
      top = Math.max(top, 1 + best(index + 1, used))
      used.delete(r)
    }
    return top
  }
  return best(0, new Set())
}

/** The same problem as a unit-capacity flow: source -> every left -> right (per edge) -> sink. */
function asUnitFlow(left: string[], right: string[], edges: [string, string][]): Graph {
  const all: [string, string][] = [
    ...left.map((l): [string, string] => ['SRC', l]),
    ...edges,
    ...right.map((r): [string, string] => [r, 'SNK']),
  ]
  return {
    ...createGraph({ directed: true, weighted: true }),
    nodes: ['SRC', ...left, ...right, 'SNK'].map((id) => ({ id })),
    edges: all.map(([source, target], i) => ({ id: `f${i + 1}`, source, target, weight: 1 })),
  }
}

describe('Hopcroft-Karp bipartite matching', () => {
  it('emits the exact documented events: level search, a first path, then a longer alternating path that reroutes the first', () => {
    const g = bipartite(['A', 'B'], ['X', 'Y'], [
      ['A', 'X'], // e1
      ['A', 'Y'], // e2
      ['B', 'X'], // e3
    ])
    expect(hopcroftKarpAlgorithm.run(g)).toEqual([
      // Phase 1, level search: both A and B are unmatched (level 0); X and Y are unmatched too (level 1)
      { type: 'enqueue', nodeId: 'A', structure: 'queue' },
      { type: 'update_distance', nodeId: 'A', distance: 0, previousDistance: null },
      { type: 'enqueue', nodeId: 'B', structure: 'queue' },
      { type: 'update_distance', nodeId: 'B', distance: 0, previousDistance: null },
      { type: 'dequeue', nodeId: 'A', structure: 'queue' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'X' },
      { type: 'enqueue', nodeId: 'X', structure: 'queue', fromNodeId: 'A' },
      { type: 'update_distance', nodeId: 'X', distance: 1, previousDistance: null, viaNodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e2', source: 'A', target: 'Y' },
      { type: 'enqueue', nodeId: 'Y', structure: 'queue', fromNodeId: 'A' },
      { type: 'update_distance', nodeId: 'Y', distance: 1, previousDistance: null, viaNodeId: 'A' },
      { type: 'mark_visited', nodeId: 'A' },
      { type: 'dequeue', nodeId: 'B', structure: 'queue' },
      { type: 'visit_node', nodeId: 'B' },
      { type: 'mark_visited', nodeId: 'B' }, // X is already levelled, so B adds nothing new
      // Phase 1, paths: A takes X; then B has only X, which is used, so B is a dead end
      { type: 'enqueue', nodeId: 'A', structure: 'stack' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'X' },
      { type: 'enqueue', nodeId: 'X', structure: 'stack', fromNodeId: 'A' },
      { type: 'visit_node', nodeId: 'X' },
      { type: 'augment_path', path: ['A', 'X'], bottleneck: 1, totalFlow: 1 },
      { type: 'flow_update', edgeId: 'e1', source: 'A', target: 'X', flow: 1, previousFlow: 0, capacity: 1 },
      { type: 'enqueue', nodeId: 'B', structure: 'stack' },
      { type: 'visit_node', nodeId: 'B' },
      { type: 'dequeue', nodeId: 'B', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'B' },
      // Phase 2, level search: only B is unmatched; B -> X (level 1), X -> A along the matched edge (level 2), A -> Y (level 3, unmatched)
      { type: 'enqueue', nodeId: 'B', structure: 'queue' },
      { type: 'update_distance', nodeId: 'B', distance: 0, previousDistance: null },
      { type: 'dequeue', nodeId: 'B', structure: 'queue' },
      { type: 'visit_node', nodeId: 'B' },
      { type: 'relax_edge', edgeId: 'e3', source: 'B', target: 'X' },
      { type: 'enqueue', nodeId: 'X', structure: 'queue', fromNodeId: 'B' },
      { type: 'update_distance', nodeId: 'X', distance: 1, previousDistance: null, viaNodeId: 'B' },
      { type: 'mark_visited', nodeId: 'B' },
      { type: 'dequeue', nodeId: 'X', structure: 'queue' },
      { type: 'visit_node', nodeId: 'X' },
      { type: 'relax_edge', edgeId: 'e1', source: 'X', target: 'A' }, // the matched edge, walked from the right side back to the left
      { type: 'enqueue', nodeId: 'A', structure: 'queue', fromNodeId: 'X' },
      { type: 'update_distance', nodeId: 'A', distance: 2, previousDistance: null, viaNodeId: 'X' },
      { type: 'mark_visited', nodeId: 'X' },
      { type: 'dequeue', nodeId: 'A', structure: 'queue' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e2', source: 'A', target: 'Y' },
      { type: 'enqueue', nodeId: 'Y', structure: 'queue', fromNodeId: 'A' },
      { type: 'update_distance', nodeId: 'Y', distance: 3, previousDistance: null, viaNodeId: 'A' },
      { type: 'mark_visited', nodeId: 'A' },
      // Phase 2, paths: B -> X -> A -> Y, flipping e3 and e2 on and e1 off
      { type: 'enqueue', nodeId: 'B', structure: 'stack' },
      { type: 'visit_node', nodeId: 'B' },
      { type: 'relax_edge', edgeId: 'e3', source: 'B', target: 'X' },
      { type: 'enqueue', nodeId: 'X', structure: 'stack', fromNodeId: 'B' },
      { type: 'visit_node', nodeId: 'X' },
      { type: 'relax_edge', edgeId: 'e1', source: 'X', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'stack', fromNodeId: 'X' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e2', source: 'A', target: 'Y' },
      { type: 'enqueue', nodeId: 'Y', structure: 'stack', fromNodeId: 'A' },
      { type: 'visit_node', nodeId: 'Y' },
      { type: 'augment_path', path: ['B', 'X', 'A', 'Y'], bottleneck: 1, totalFlow: 2 },
      { type: 'flow_update', edgeId: 'e3', source: 'B', target: 'X', flow: 1, previousFlow: 0, capacity: 1 },
      { type: 'flow_update', edgeId: 'e1', source: 'A', target: 'X', flow: 0, previousFlow: 1, capacity: 1 }, // A gives up X
      { type: 'flow_update', edgeId: 'e2', source: 'A', target: 'Y', flow: 1, previousFlow: 0, capacity: 1 },
      {
        type: 'finish',
        result: {
          size: 2,
          matching: [
            { edgeId: 'e2', left: 'A', right: 'Y' },
            { edgeId: 'e3', left: 'B', right: 'X' },
          ],
          phases: 2,
        },
      },
    ])
  })

  it('finds a maximum matching, checked against a brute-force search, on many random small bipartite graphs', () => {
    const rand = seededRandom(1201)
    for (let trial = 0; trial < 60; trial++) {
      const { left, edges, graph } = randomBipartite(rand, 5, 5, 3 + rand(12))
      expect(result(hopcroftKarpAlgorithm.run(graph)).size).toBe(bruteForceMatching(left, edges))
    }
  })

  it("matches Edmonds-Karp's maximum flow on the same problem as a unit network, on many larger graphs", () => {
    const rand = seededRandom(1302)
    for (let trial = 0; trial < 40; trial++) {
      const { left, right, edges, graph } = randomBipartite(rand, 12 + rand(8), 12 + rand(8), 30 + rand(50))
      const flow = edmondsKarpAlgorithm.run(asUnitFlow(left, right, edges), { startNodeId: 'SRC', goalNodeId: 'SNK' })
      const last = flow[flow.length - 1]
      if (last.type !== 'finish') throw new Error('no finish')
      expect(result(hopcroftKarpAlgorithm.run(graph)).size).toBe((last.result as unknown as { maxFlow: number }).maxFlow)
    }
  })

  it('reports a valid matching that its flow events replay to exactly', () => {
    const rand = seededRandom(1403)
    for (let trial = 0; trial < 30; trial++) {
      const { graph } = randomBipartite(rand, 8, 8, 8 + rand(20))
      const events = hopcroftKarpAlgorithm.run(graph)
      const r = result(events)
      expect(r.matching).toHaveLength(r.size)
      const used = new Set<string>()
      for (const pair of r.matching) {
        const edge = graph.edges.find((e) => e.id === pair.edgeId)
        expect([edge?.source, edge?.target].sort()).toEqual([pair.left, pair.right].sort()) // a real edge joining the two
        expect(used.has(pair.left) || used.has(pair.right)).toBe(false) // nobody is used twice
        used.add(pair.left)
        used.add(pair.right)
      }
      const flow = new Map<string, number>()
      let lastTotal = 0
      for (const event of events) {
        if (event.type === 'flow_update') {
          expect(event.capacity).toBe(1)
          expect(event.previousFlow).toBe(flow.get(event.edgeId) ?? 0)
          expect([0, 1]).toContain(event.flow)
          flow.set(event.edgeId, event.flow)
        }
        if (event.type === 'augment_path') {
          expect(event.totalFlow).toBe(lastTotal + 1) // the matching grows by exactly one per path
          lastTotal = event.totalFlow
        }
      }
      expect(lastTotal).toBe(r.size)
      const matchedByFlow = [...flow.entries()].filter(([, value]) => value === 1).map(([id]) => id).sort()
      expect(matchedByFlow).toEqual(r.matching.map((pair) => pair.edgeId).sort())
    }
  })

  it('uses alternating paths that never get shorter, and about sqrt(V) phases at most', () => {
    const rand = seededRandom(1504)
    let sawLongPath = false
    for (let trial = 0; trial < 40; trial++) {
      const { graph } = randomBipartite(rand, 20, 20, 25 + rand(30))
      const events = hopcroftKarpAlgorithm.run(graph)
      const lengths = events.flatMap((e) => (e.type === 'augment_path' ? [e.path.length - 1] : []))
      for (const length of lengths) expect(length % 2).toBe(1) // unmatched, then (matched, unmatched) pairs
      for (let i = 1; i < lengths.length; i++) expect(lengths[i]).toBeGreaterThanOrEqual(lengths[i - 1])
      if (lengths.some((length) => length > 1)) sawLongPath = true
      expect(result(events).phases).toBeLessThanOrEqual(2 * Math.ceil(Math.sqrt(graph.nodes.length)))
    }
    expect(sawLongPath).toBe(true) // the sample really needed rerouting
  })

  it('handles an empty graph, nodes with no edges, and complete bipartite graphs', () => {
    expect(result(hopcroftKarpAlgorithm.run(bipartite([], [], []))).size).toBe(0)
    const noEdges = hopcroftKarpAlgorithm.run(bipartite(['A', 'B'], ['X'], []))
    expect(result(noEdges)).toEqual({ size: 0, matching: [], phases: 0 })
    const k33 = bipartite(['A', 'B', 'C'], ['X', 'Y', 'Z'], [
      ['A', 'X'], ['A', 'Y'], ['A', 'Z'],
      ['B', 'X'], ['B', 'Y'], ['B', 'Z'],
      ['C', 'X'], ['C', 'Y'], ['C', 'Z'],
    ])
    expect(result(hopcroftKarpAlgorithm.run(k33)).size).toBe(3)
    const k25 = bipartite(['A', 'B'], ['P', 'Q', 'R', 'S', 'T'], ['A', 'B'].flatMap((l) => ['P', 'Q', 'R', 'S', 'T'].map((r): [string, string] => [l, r])))
    expect(result(hopcroftKarpAlgorithm.run(k25)).size).toBe(2) // limited by the smaller side
  })

  it('ignores edge direction and weights, and always reports a capacity of 1', () => {
    const edges: [string, string][] = [['A', 'X'], ['A', 'Y'], ['B', 'X'], ['C', 'Y'], ['C', 'Z'], ['D', 'Z']]
    const plain = bipartite(['A', 'B', 'C', 'D'], ['X', 'Y', 'Z'], edges)
    const reversed = bipartite(['A', 'B', 'C', 'D'], ['X', 'Y', 'Z'], edges.map(([l, r]): [string, string] => [r, l]), { directed: true })
    const weighted = bipartite(['A', 'B', 'C', 'D'], ['X', 'Y', 'Z'], edges, { weighted: true })
    const size = result(hopcroftKarpAlgorithm.run(plain)).size
    expect(size).toBe(3)
    expect(result(hopcroftKarpAlgorithm.run(reversed)).size).toBe(size)
    const weightedEvents = hopcroftKarpAlgorithm.run(weighted)
    expect(result(weightedEvents).size).toBe(size)
    for (const event of weightedEvents) if (event.type === 'flow_update') expect(event.capacity).toBe(1) // not the weight 7
  })

  it('uses just one of several parallel edges between the same pair', () => {
    const g = bipartite(['A'], ['X'], [
      ['A', 'X'], // e1
      ['A', 'X'], // e2
    ])
    expect(result(hopcroftKarpAlgorithm.run(g))).toEqual({ size: 1, matching: [{ edgeId: 'e1', left: 'A', right: 'X' }], phases: 1 })
  })

  it('requires a bipartite graph: the picker is told why a triangle or a self-loop cannot be matched', () => {
    expect(hopcroftKarpAlgorithm.requirements).toEqual({ bipartite: true })
    expect(hopcroftKarpAlgorithm.category).toBe('matching')
    const triangle = bipartite(['A', 'B', 'C'], [], [['A', 'B'], ['B', 'C'], ['C', 'A']])
    expect(checkRequirements(hopcroftKarpAlgorithm, triangle)).toEqual(['Requires a bipartite graph.'])
    expect(checkRequirements(hopcroftKarpAlgorithm, bipartite(['A'], [], [['A', 'A']]))).toEqual(['Requires a bipartite graph.'])
    expect(checkRequirements(hopcroftKarpAlgorithm, bipartite(['A'], ['X'], [['A', 'X']]))).toEqual([])
    expect(checkRequirements(hopcroftKarpAlgorithm, bipartite(['A'], ['X'], [['X', 'A']], { directed: true }))).toEqual([])
    expect(() => hopcroftKarpAlgorithm.run(triangle)).toThrow(/bipartite/)
  })

  it('handles a 20,000-node path without overflowing the call stack (the searches are iterative)', () => {
    const n = 20000
    const g: Graph = {
      ...createGraph(),
      nodes: Array.from({ length: n }, (_, i) => ({ id: `v${i}` })),
      edges: Array.from({ length: n - 1 }, (_, i) => ({ id: `e${i + 1}`, source: `v${i}`, target: `v${i + 1}` })),
    }
    expect(result(hopcroftKarpAlgorithm.run(g)).size).toBe(n / 2) // a path of even length has a perfect matching
  })
})

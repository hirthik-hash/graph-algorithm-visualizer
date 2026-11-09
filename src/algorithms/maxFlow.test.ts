import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { dinicAlgorithm } from './dinic'
import { edmondsKarpAlgorithm } from './edmondsKarp'
import { depthFirstPath, runMaxFlow } from './flowNetwork'
import { fordFulkersonAlgorithm } from './fordFulkerson'

function network(nodeIds: string[], edges: [string, string, number][]): Graph {
  return {
    ...createGraph({ directed: true, weighted: true }),
    nodes: nodeIds.map((id) => ({ id })),
    edges: edges.map(([source, target, weight], i) => ({ id: `e${i + 1}`, source, target, weight })),
  }
}

interface MinCut {
  sourceSide: string[]
  cutEdgeIds: string[]
  capacity: number
}
interface FlowResult {
  maxFlow: number
  augmentations: number
  flows: Record<string, number>
  minCut: MinCut | null
}
function result(events: AlgorithmEvent[]): FlowResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as FlowResult
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s % n
  }
}

/** Random directed network; capacities 0..9 (zeros happen), self-loops and parallel edges by chance. Source is n0, sink is the last node. */
function randomNetwork(rand: (n: number) => number, nodeCount: number, edgeCount: number): Graph {
  const ids = Array.from({ length: nodeCount }, (_, i) => `n${i}`)
  const edges: [string, string, number][] = Array.from({ length: edgeCount }, () => [`n${rand(nodeCount)}`, `n${rand(nodeCount)}`, rand(10)])
  return network(ids, edges)
}

/** Independent reference: the smallest total capacity leaving any source-side set (try every set of the other nodes). */
function bruteForceMinCut(g: Graph, source: string, sink: string): number {
  const others = g.nodes.map((n) => n.id).filter((id) => id !== source && id !== sink)
  let best = Infinity
  for (let mask = 0; mask < 1 << others.length; mask++) {
    const side = new Set<string>([source, ...others.filter((_, i) => mask & (1 << i))])
    let capacity = 0
    for (const e of g.edges) if (side.has(e.source) && !side.has(e.target)) capacity += e.weight ?? 0
    best = Math.min(best, capacity)
  }
  return best
}

const optionsFor = (g: Graph) => ({ startNodeId: g.nodes[0].id, goalNodeId: g.nodes[g.nodes.length - 1].id })

describe('Ford-Fulkerson: exact events', () => {
  it('emits the exact documented events: a depth-first search, the push, then the failed search and the cut', () => {
    const g = network(['S', 'A', 'T'], [
      ['S', 'A', 3], // e1
      ['A', 'T', 2], // e2
    ])
    expect(fordFulkersonAlgorithm.run(g, { startNodeId: 'S', goalNodeId: 'T' })).toEqual([
      // Search 1: S -> A -> T
      { type: 'enqueue', nodeId: 'S', structure: 'stack' },
      { type: 'visit_node', nodeId: 'S' },
      { type: 'relax_edge', edgeId: 'e1', source: 'S', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'stack', fromNodeId: 'S' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e2', source: 'A', target: 'T' },
      { type: 'enqueue', nodeId: 'T', structure: 'stack', fromNodeId: 'A' },
      { type: 'visit_node', nodeId: 'T' },
      // The bottleneck is e2 (capacity 2)
      { type: 'augment_path', path: ['S', 'A', 'T'], bottleneck: 2, totalFlow: 2 },
      { type: 'flow_update', edgeId: 'e1', source: 'S', target: 'A', flow: 2, previousFlow: 0, capacity: 3 },
      { type: 'flow_update', edgeId: 'e2', source: 'A', target: 'T', flow: 2, previousFlow: 0, capacity: 2 },
      // Search 2: e2 is full, so the search gets stuck at A
      { type: 'enqueue', nodeId: 'S', structure: 'stack' },
      { type: 'visit_node', nodeId: 'S' },
      { type: 'relax_edge', edgeId: 'e1', source: 'S', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'stack', fromNodeId: 'S' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'dequeue', nodeId: 'A', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'A' },
      { type: 'dequeue', nodeId: 'S', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'S' },
      // Everything reached by the failed search is the source side of the minimum cut
      { type: 'min_cut_found', sourceSide: ['S', 'A'], cutEdgeIds: ['e2'], capacity: 2 },
      {
        type: 'finish',
        result: {
          maxFlow: 2,
          augmentations: 1,
          flows: { e1: 2, e2: 2 },
          minCut: { sourceSide: ['S', 'A'], cutEdgeIds: ['e2'], capacity: 2 },
        },
      },
    ])
  })
})

describe('Edmonds-Karp: exact events', () => {
  it('emits the exact documented events: a breadth-first search, the push, then the failed search and the cut', () => {
    const g = network(['S', 'A', 'T'], [
      ['S', 'A', 3], // e1
      ['A', 'T', 2], // e2
    ])
    expect(edmondsKarpAlgorithm.run(g, { startNodeId: 'S', goalNodeId: 'T' })).toEqual([
      // Search 1: S -> A -> T, level by level
      { type: 'enqueue', nodeId: 'S', structure: 'queue' },
      { type: 'dequeue', nodeId: 'S', structure: 'queue' },
      { type: 'visit_node', nodeId: 'S' },
      { type: 'relax_edge', edgeId: 'e1', source: 'S', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'queue', fromNodeId: 'S' },
      { type: 'mark_visited', nodeId: 'S' },
      { type: 'dequeue', nodeId: 'A', structure: 'queue' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e2', source: 'A', target: 'T' },
      { type: 'enqueue', nodeId: 'T', structure: 'queue', fromNodeId: 'A' },
      { type: 'augment_path', path: ['S', 'A', 'T'], bottleneck: 2, totalFlow: 2 },
      { type: 'flow_update', edgeId: 'e1', source: 'S', target: 'A', flow: 2, previousFlow: 0, capacity: 3 },
      { type: 'flow_update', edgeId: 'e2', source: 'A', target: 'T', flow: 2, previousFlow: 0, capacity: 2 },
      // Search 2: stuck at A because e2 is full
      { type: 'enqueue', nodeId: 'S', structure: 'queue' },
      { type: 'dequeue', nodeId: 'S', structure: 'queue' },
      { type: 'visit_node', nodeId: 'S' },
      { type: 'relax_edge', edgeId: 'e1', source: 'S', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'queue', fromNodeId: 'S' },
      { type: 'mark_visited', nodeId: 'S' },
      { type: 'dequeue', nodeId: 'A', structure: 'queue' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'mark_visited', nodeId: 'A' },
      { type: 'min_cut_found', sourceSide: ['S', 'A'], cutEdgeIds: ['e2'], capacity: 2 },
      {
        type: 'finish',
        result: {
          maxFlow: 2,
          augmentations: 1,
          flows: { e1: 2, e2: 2 },
          minCut: { sourceSide: ['S', 'A'], cutEdgeIds: ['e2'], capacity: 2 },
        },
      },
    ])
  })
})

describe.each([
  ['Ford-Fulkerson', fordFulkersonAlgorithm],
  ['Edmonds-Karp', edmondsKarpAlgorithm],
  ['Dinic', dinicAlgorithm],
])('%s: maximum flow', (_name, algorithm) => {
  const run = (g: Graph) => algorithm.run(g, optionsFor(g))

  it('finds a flow as large as the smallest cut, checked by brute force over every cut, on many random networks', () => {
    const rand = seededRandom(8101)
    for (let trial = 0; trial < 60; trial++) {
      const g = randomNetwork(rand, 7, 5 + rand(14))
      const { startNodeId, goalNodeId } = optionsFor(g)
      expect(result(run(g)).maxFlow).toBe(bruteForceMinCut(g, startNodeId, goalNodeId))
    }
  })

  it('produces a valid flow: within capacity, conserved at every inner node, and equal to maxFlow at the source and sink', () => {
    const rand = seededRandom(8202)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomNetwork(rand, 9, 6 + rand(20))
      const { startNodeId, goalNodeId } = optionsFor(g)
      const r = result(run(g))
      const balance = new Map<string, number>(g.nodes.map((n) => [n.id, 0]))
      for (const e of g.edges) {
        const flow = r.flows[e.id]
        expect(flow).toBeGreaterThanOrEqual(0)
        expect(flow).toBeLessThanOrEqual(e.weight ?? 0)
        balance.set(e.source, (balance.get(e.source) ?? 0) - flow) // flow leaving
        balance.set(e.target, (balance.get(e.target) ?? 0) + flow) // flow arriving
      }
      for (const n of g.nodes) {
        if (n.id === startNodeId || n.id === goalNodeId) continue
        expect(balance.get(n.id)).toBe(0)
      }
      expect(balance.get(goalNodeId)).toBe(r.maxFlow)
      expect((balance.get(startNodeId) ?? 0) + r.maxFlow).toBe(0) // the source sends out exactly maxFlow
    }
  })

  it('reports a minimum cut whose capacity equals the maximum flow, made only of full edges leaving the source side', () => {
    const rand = seededRandom(8303)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomNetwork(rand, 8, 6 + rand(16))
      const { startNodeId, goalNodeId } = optionsFor(g)
      const r = result(run(g))
      const cut = r.minCut as MinCut
      const side = new Set(cut.sourceSide)
      expect(side.has(startNodeId)).toBe(true)
      expect(side.has(goalNodeId)).toBe(false)
      const leaving = g.edges.filter((e) => (e.weight ?? 0) > 0 && side.has(e.source) && !side.has(e.target)).map((e) => e.id)
      expect(cut.cutEdgeIds).toEqual(leaving)
      for (const id of cut.cutEdgeIds) expect(r.flows[id]).toBe(g.edges.find((e) => e.id === id)?.weight)
      expect(cut.capacity).toBe(r.maxFlow)
    }
  })

  it('keeps its events consistent with its result: rising totals, one flow_update per edge on each path, and a replay that matches the final flows', () => {
    const rand = seededRandom(8404)
    for (let trial = 0; trial < 30; trial++) {
      const g = randomNetwork(rand, 8, 6 + rand(16))
      const events = run(g)
      const r = result(events)
      const flow = new Map<string, number>()
      let lastTotal = 0
      let augments = 0
      events.forEach((event, i) => {
        if (event.type === 'augment_path') {
          augments++
          expect(event.totalFlow).toBeGreaterThan(lastTotal)
          lastTotal = event.totalFlow
          const updates = events.slice(i + 1, i + event.path.length).filter((e) => e.type === 'flow_update')
          expect(updates).toHaveLength(event.path.length - 1)
        }
        if (event.type === 'flow_update') {
          expect(event.previousFlow).toBe(flow.get(event.edgeId) ?? 0) // each update continues from the last
          flow.set(event.edgeId, event.flow)
        }
      })
      expect(augments).toBe(r.augmentations)
      expect(lastTotal).toBe(r.maxFlow)
      for (const [id, value] of Object.entries(r.flows)) expect(flow.get(id) ?? 0).toBe(value)
    }
  })

  it('only narrates arcs that extend the search: every relax_edge is immediately followed by the enqueue of its target', () => {
    const rand = seededRandom(8505)
    for (let trial = 0; trial < 30; trial++) {
      const g = randomNetwork(rand, 9, 8 + rand(20))
      const events = run(g)
      events.forEach((event, i) => {
        if (event.type !== 'relax_edge') return
        const next = events[i + 1]
        expect(next.type).toBe('enqueue')
        if (next.type === 'enqueue') {
          expect(next.nodeId).toBe(event.target)
          expect(next.fromNodeId).toBe(event.source)
        }
      })
    }
  })

  it('finds no flow when the sink cannot be reached, and the cut is everything the source can reach', () => {
    const g = network(['S', 'A', 'B', 'T'], [
      ['S', 'A', 5],
      ['A', 'B', 5],
      ['T', 'B', 5], // points the wrong way
    ])
    const events = run(g)
    expect(events.some((e) => e.type === 'augment_path')).toBe(false)
    expect(result(events)).toEqual({
      maxFlow: 0,
      augmentations: 0,
      flows: { e1: 0, e2: 0, e3: 0 },
      minCut: { sourceSide: ['S', 'A', 'B'], cutEdgeIds: [], capacity: 0 },
    })
  })

  it('sends nothing when the source and the sink are the same node', () => {
    const g = network(['A', 'B'], [['A', 'B', 4]])
    const events = algorithm.run(g, { startNodeId: 'A', goalNodeId: 'A' })
    expect(events).toEqual([{ type: 'finish', result: { maxFlow: 0, augmentations: 0, flows: { e1: 0 }, minCut: null } }])
  })

  it('adds up parallel edges, handles edges in both directions, and ignores self-loops and zero-capacity edges', () => {
    const parallel = network(['S', 'T'], [
      ['S', 'T', 2],
      ['S', 'T', 3],
    ])
    expect(result(run(parallel)).maxFlow).toBe(5)

    const bothWays = network(['S', 'A', 'T'], [
      ['S', 'A', 4],
      ['A', 'S', 9], // an edge back toward the source is no use
      ['A', 'T', 3],
      ['T', 'A', 7], // and neither is one leaving the sink
    ])
    expect(result(run(bothWays)).maxFlow).toBe(3)

    const noise = network(['S', 'A', 'T'], [
      ['S', 'A', 5],
      ['A', 'A', 8], // self-loop
      ['A', 'T', 0], // zero capacity
      ['S', 'T', 1],
    ])
    const r = result(run(noise))
    expect(r.maxFlow).toBe(1)
    expect(r.flows).toEqual({ e1: 0, e2: 0, e3: 0, e4: 1 })
  })

  it('treats an unweighted graph as unit capacities, ignoring any stored weights', () => {
    const g: Graph = {
      ...createGraph({ directed: true }), // weighted: false
      nodes: [{ id: 'S' }, { id: 'A' }, { id: 'T' }],
      edges: [
        { id: 'e1', source: 'S', target: 'A', weight: 99 },
        { id: 'e2', source: 'A', target: 'T', weight: 99 },
      ],
    }
    expect(result(algorithm.run(g, { startNodeId: 'S', goalNodeId: 'T' })).maxFlow).toBe(1)
  })

  it('handles a 20,000-node chain without overflowing the call stack (the searches are iterative)', () => {
    const n = 20000
    const g: Graph = {
      ...createGraph({ directed: true, weighted: true }),
      nodes: Array.from({ length: n }, (_, i) => ({ id: `n${i}` })),
      edges: Array.from({ length: n - 1 }, (_, i) => ({ id: `e${i}`, source: `n${i}`, target: `n${i + 1}`, weight: 5 })),
    }
    const r = result(run(g))
    expect(r.maxFlow).toBe(5)
    expect(r.augmentations).toBe(1)
  })

  it('requires a directed weighted graph with non-negative weights, a start node and a goal node', () => {
    expect(algorithm.requirements).toEqual({
      graphType: 'directed',
      weighted: true,
      nonNegativeWeights: true,
      startNode: true,
      goalNode: true,
    })
    expect(algorithm.category).toBe('flow')
    expect(checkRequirements(algorithm, createGraph())).toEqual([
      'Requires a directed graph.',
      'Requires a weighted graph.',
      'Requires a start node.',
      'Requires a goal node.',
    ])
  })

  it('throws a clear error when the source or the sink is not in the graph', () => {
    const g = network(['A', 'B'], [['A', 'B', 1]])
    expect(() => algorithm.run(g, { startNodeId: 'Z', goalNodeId: 'B' })).toThrow(/source/)
    expect(() => algorithm.run(g, { startNodeId: 'A', goalNodeId: 'Z' })).toThrow(/sink/)
  })
})

describe('Ford-Fulkerson versus Edmonds-Karp', () => {
  it('pulls flow back along a reverse arc when the second path crosses the middle edge the other way', () => {
    const g = network(['s', 'a', 'b', 't'], [
      ['s', 'a', 1], // e1
      ['s', 'b', 1], // e2
      ['a', 'b', 1], // e3: the first path uses it, the second path cancels it
      ['a', 't', 1], // e4
      ['b', 't', 1], // e5
    ])
    const events = fordFulkersonAlgorithm.run(g, { startNodeId: 's', goalNodeId: 't' })
    const paths = events.flatMap((e) => (e.type === 'augment_path' ? [e.path] : []))
    expect(paths).toEqual([
      ['s', 'a', 'b', 't'],
      ['s', 'b', 'a', 't'], // goes b -> a against the stored direction of e3
    ])
    expect(events).toContainEqual({ type: 'flow_update', edgeId: 'e3', source: 'a', target: 'b', flow: 0, previousFlow: 1, capacity: 1 })
    expect(result(events).flows).toEqual({ e1: 1, e2: 1, e3: 0, e4: 1, e5: 1 })
  })

  it('agree on the maximum flow on many larger random networks', () => {
    const rand = seededRandom(8606)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomNetwork(rand, 30, 60 + rand(80))
      const options = optionsFor(g)
      expect(result(fordFulkersonAlgorithm.run(g, options)).maxFlow).toBe(result(edmondsKarpAlgorithm.run(g, options)).maxFlow)
    }
  })

  it('Edmonds-Karp never uses a shorter augmenting path than the one before it', () => {
    const rand = seededRandom(8707)
    let sawSeveralPaths = false
    for (let trial = 0; trial < 40; trial++) {
      const g = randomNetwork(rand, 12, 15 + rand(25))
      const lengths = edmondsKarpAlgorithm.run(g, optionsFor(g)).flatMap((e) => (e.type === 'augment_path' ? [e.path.length - 1] : []))
      if (lengths.length > 1) sawSeveralPaths = true
      for (let i = 1; i < lengths.length; i++) expect(lengths[i]).toBeGreaterThanOrEqual(lengths[i - 1])
    }
    expect(sawSeveralPaths).toBe(true)
  })

  it('stops with a clear error instead of running without limit when the augmentation cap is reached', () => {
    const g = network(['S', 'T'], Array.from({ length: 10 }, () => ['S', 'T', 1] as [string, string, number])) // ten parallel unit edges: ten paths
    const options = { startNodeId: 'S', goalNodeId: 'T' }
    expect(() => runMaxFlow(g, options, depthFirstPath, 'Test', 3)).toThrow(/stopped after 3 augmenting paths/)
    expect(result(runMaxFlow(g, options, depthFirstPath, 'Test', 10)).maxFlow).toBe(10) // exactly at the cap is fine
  })
})

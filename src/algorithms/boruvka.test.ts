import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { boruvkaAlgorithm } from './boruvka'
import { kruskalAlgorithm } from './kruskal'

function weightedGraph(nodeIds: string[], edges: [string, string, number][]): Graph {
  return {
    ...createGraph({ weighted: true }),
    nodes: nodeIds.map((id) => ({ id })),
    edges: edges.map(([source, target, weight], i) => ({ id: `e${i + 1}`, source, target, weight })),
  }
}

const run = (g: Graph) => boruvkaAlgorithm.run(g)

interface Result {
  mstEdgeIds: string[]
  totalWeight: number
  treeCount: number
  rounds: number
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

/** Random undirected graph; weights 1..4 so ties are common. Self-loops and parallel edges happen by chance. */
function randomGraph(rand: (n: number) => number, nodeCount: number, edgeCount: number, weighted: boolean): Graph {
  return {
    ...createGraph({ weighted }),
    nodes: Array.from({ length: nodeCount }, (_, i) => ({ id: `n${i}` })),
    edges: Array.from({ length: edgeCount }, (_, i) => ({
      id: `e${i + 1}`,
      source: `n${rand(nodeCount)}`,
      target: `n${rand(nodeCount)}`,
      ...(weighted ? { weight: 1 + rand(4) } : {}),
    })),
  }
}

/** Independent reference: try every edge subset; the cheapest acyclic one with V - (components) edges is a minimum spanning forest. */
function bruteForceMstWeight(g: Graph): number {
  const ids = g.nodes.map((n) => n.id)
  const index = new Map(ids.map((id, i) => [id, i]))
  const find = (parent: number[], x: number): number => (parent[x] === x ? x : find(parent, parent[x]))

  const all = ids.map((_, i) => i)
  for (const e of g.edges) {
    const a = find(all, index.get(e.source)!)
    const b = find(all, index.get(e.target)!)
    if (a !== b) all[a] = b
  }
  const components = new Set(ids.map((_, i) => find(all, i))).size
  const needed = ids.length - components

  let best = Infinity
  for (let mask = 0; mask < 1 << g.edges.length; mask++) {
    const parent = ids.map((_, i) => i)
    let count = 0
    let weight = 0
    let acyclic = true
    for (let i = 0; i < g.edges.length && acyclic; i++) {
      if (!(mask & (1 << i))) continue
      const e = g.edges[i]
      const a = find(parent, index.get(e.source)!)
      const b = find(parent, index.get(e.target)!)
      if (a === b) acyclic = false
      else parent[a] = b
      count++
      weight += g.weighted ? (e.weight ?? 1) : 1
    }
    if (acyclic && count === needed && weight < best) best = weight
  }
  return best
}

describe("Boruvka's minimum spanning tree", () => {
  it('emits the exact documented events: candidates, then the chosen edges, round by round', () => {
    const g = weightedGraph(['A', 'B', 'C', 'D'], [
      ['A', 'B', 1], // e1
      ['C', 'D', 2], // e2
      ['B', 'C', 5], // e3
    ])
    expect(run(g)).toEqual([
      // Round 1: all four nodes are separate components, so all three edges are candidates.
      { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B', weight: 1 },
      { type: 'relax_edge', edgeId: 'e2', source: 'C', target: 'D', weight: 2 },
      { type: 'relax_edge', edgeId: 'e3', source: 'B', target: 'C', weight: 5 },
      // A and B both chose e1 (added once); C and D both chose e2. e3 was nobody's cheapest.
      { type: 'add_to_mst', edgeId: 'e1', source: 'A', target: 'B', weight: 1 },
      { type: 'add_to_mst', edgeId: 'e2', source: 'C', target: 'D', weight: 2 },
      // Round 2: {A,B} and {C,D}; the only edge between them is e3.
      { type: 'relax_edge', edgeId: 'e3', source: 'B', target: 'C', weight: 5 },
      { type: 'add_to_mst', edgeId: 'e3', source: 'B', target: 'C', weight: 5 },
      { type: 'finish', result: { mstEdgeIds: ['e1', 'e2', 'e3'], totalWeight: 8, treeCount: 1, rounds: 2 } },
    ])
  })

  it("picks exactly the edges Kruskal's picks on many random weighted graphs (ties included)", () => {
    const rand = seededRandom(606)
    for (let trial = 0; trial < 60; trial++) {
      const g = randomGraph(rand, 9, 4 + rand(14), true)
      const mine = result(run(g))
      const theirs = result(kruskalAlgorithm.run(g))
      expect([...mine.mstEdgeIds].sort()).toEqual([...theirs.mstEdgeIds].sort())
      expect(mine.totalWeight).toBe(theirs.totalWeight)
      expect(mine.treeCount).toBe(theirs.treeCount)
    }
  })

  it("picks exactly the edges Kruskal's picks on many random unweighted graphs (every edge ties)", () => {
    const rand = seededRandom(707)
    for (let trial = 0; trial < 60; trial++) {
      const g = randomGraph(rand, 9, 4 + rand(14), false)
      const mine = result(run(g))
      const theirs = result(kruskalAlgorithm.run(g))
      expect([...mine.mstEdgeIds].sort()).toEqual([...theirs.mstEdgeIds].sort())
      expect(mine.totalWeight).toBe(theirs.totalWeight)
    }
  })

  it('has the same total weight as an independent brute-force search over all edge subsets', () => {
    const rand = seededRandom(808)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomGraph(rand, 6, 3 + rand(7), true) // at most 9 edges: 512 subsets
      expect(result(run(g)).totalWeight).toBe(bruteForceMstWeight(g))
    }
  })

  it('adds each chosen edge exactly once, even when both of its components chose it', () => {
    const rand = seededRandom(909)
    for (let trial = 0; trial < 60; trial++) {
      const g = randomGraph(rand, 9, 4 + rand(14), true)
      const events = run(g)
      const added = events.flatMap((e) => (e.type === 'add_to_mst' ? [e.edgeId] : []))
      expect(new Set(added).size).toBe(added.length)
      expect(added).toEqual(result(events).mstEdgeIds)
    }
  })

  it('on a disconnected graph builds a spanning forest, one tree per component', () => {
    const g = weightedGraph(['A', 'B', 'C', 'D', 'E'], [
      ['A', 'B', 3],
      ['B', 'C', 1],
      ['D', 'E', 2], // E is connected to D; A-B-C is a separate component
    ])
    const r = result(run(g))
    expect(r.treeCount).toBe(2)
    expect(r.mstEdgeIds).toHaveLength(3) // 5 nodes - 2 trees
    expect(r.totalWeight).toBe(6)
  })

  it('does nothing for a graph with no edges, and for an empty graph', () => {
    const isolated = weightedGraph(['A', 'B', 'C'], [])
    expect(run(isolated)).toEqual([{ type: 'finish', result: { mstEdgeIds: [], totalWeight: 0, treeCount: 3, rounds: 0 } }])
    expect(run(weightedGraph([], []))).toEqual([{ type: 'finish', result: { mstEdgeIds: [], totalWeight: 0, treeCount: 0, rounds: 0 } }])
  })

  it('ignores self-loops and chooses the cheapest of several parallel edges', () => {
    const g = weightedGraph(['A', 'B'], [
      ['A', 'B', 5], // e1
      ['A', 'B', 2], // e2: the cheaper parallel edge
      ['A', 'A', 1], // e3: a self-loop, never useful
    ])
    expect(result(run(g))).toEqual({ mstEdgeIds: ['e2'], totalWeight: 2, treeCount: 1, rounds: 1 })
  })

  it('finishes within log2(V) rounds', () => {
    const rand = seededRandom(1010)
    for (let trial = 0; trial < 60; trial++) {
      const g = randomGraph(rand, 9, 4 + rand(14), true)
      expect(result(run(g)).rounds).toBeLessThanOrEqual(Math.ceil(Math.log2(9)))
    }
  })

  it('ignores stored weights while the graph is unweighted (they are hidden, as in Kruskal)', () => {
    const g: Graph = {
      ...createGraph(), // weighted: false
      nodes: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
      edges: [
        { id: 'e1', source: 'A', target: 'B', weight: 99 },
        { id: 'e2', source: 'B', target: 'C', weight: 1 },
      ],
    }
    const events = run(g)
    expect(result(events).totalWeight).toBe(2) // two edges at the default weight 1
    expect(events.some((e) => 'weight' in e)).toBe(false)
  })

  it('requires an undirected graph and no start node', () => {
    expect(boruvkaAlgorithm.requirements).toEqual({ graphType: 'undirected' })
    expect(boruvkaAlgorithm.category).toBe('spanning-tree')
    expect(checkRequirements(boruvkaAlgorithm, createGraph({ directed: true }))).toEqual(['Requires an undirected graph.'])
  })

  it('handles a 20,000-node chain (iterative, a few rounds, no recursion)', () => {
    const n = 20000
    const g: Graph = {
      ...createGraph(),
      nodes: Array.from({ length: n }, (_, i) => ({ id: `n${i}` })),
      edges: Array.from({ length: n - 1 }, (_, i) => ({ id: `e${i}`, source: `n${i}`, target: `n${i + 1}` })),
    }
    const r = result(run(g))
    expect(r.treeCount).toBe(1)
    expect(r.mstEdgeIds).toHaveLength(n - 1)
  })
})

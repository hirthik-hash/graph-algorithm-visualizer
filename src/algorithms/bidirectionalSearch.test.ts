import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { bfsAlgorithm } from './bfs'
import { bidirectionalSearchAlgorithm } from './bidirectionalSearch'

function makeGraph(nodeIds: string[], edges: [string, string][], directed: boolean): Graph {
  return {
    ...createGraph({ directed }),
    nodes: nodeIds.map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target })),
  }
}
const undirected = (ids: string[], edges: [string, string][]) => makeGraph(ids, edges, false)
const directed = (ids: string[], edges: [string, string][]) => makeGraph(ids, edges, true)

const search = (g: Graph, startNodeId: string, goalNodeId: string) =>
  bidirectionalSearchAlgorithm.run(g, { startNodeId, goalNodeId })

interface Result {
  found: boolean
  path: string[] | null
  hops: number | null
}
function result(events: AlgorithmEvent[]): Result {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as Result
}

/** Independent reference: plain BFS distance in edges, respecting direction (null = unreachable). */
function bfsDistance(g: Graph, from: string, to: string): number | null {
  const out = new Map<string, string[]>(g.nodes.map((n) => [n.id, []]))
  for (const e of g.edges) {
    out.get(e.source)?.push(e.target)
    if (!g.directed) out.get(e.target)?.push(e.source)
  }
  const dist = new Map<string, number>([[from, 0]])
  const queue = [from]
  for (let head = 0; head < queue.length; head++) {
    for (const next of out.get(queue[head]) ?? []) {
      if (!dist.has(next)) {
        dist.set(next, (dist.get(queue[head]) ?? 0) + 1)
        queue.push(next)
      }
    }
  }
  return dist.get(to) ?? null
}

/** A returned path must start and end correctly and every step must be a real edge (in the right direction). */
function isValidPath(g: Graph, path: string[], from: string, to: string): boolean {
  if (path[0] !== from || path[path.length - 1] !== to) return false
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i], path[i + 1]]
    const joined = g.edges.some((e) => (e.source === a && e.target === b) || (!g.directed && e.source === b && e.target === a))
    if (!joined) return false
  }
  return true
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s % n
  }
}

function randomCase(rand: (n: number) => number, isDirected: boolean) {
  const n = 9
  const ids = Array.from({ length: n }, (_, i) => `n${i}`)
  const edges: [string, string][] = Array.from({ length: 4 + rand(14) }, () => [`n${rand(n)}`, `n${rand(n)}`])
  return { g: makeGraph(ids, edges, isDirected), from: `n${rand(n)}`, to: `n${rand(n)}` } // self-loops and parallel edges by chance
}

describe('Bidirectional Search', () => {
  it('emits the exact documented events for a 3-node path (the two searches meet in the middle)', () => {
    const g = undirected(['A', 'B', 'C'], [
      ['A', 'B'],
      ['B', 'C'],
    ])
    expect(search(g, 'A', 'C')).toEqual([
      { type: 'enqueue', nodeId: 'A', structure: 'queue' }, // forward search starts at the start node
      { type: 'enqueue', nodeId: 'C', structure: 'queue' }, // backward search starts at the goal
      { type: 'dequeue', nodeId: 'A', structure: 'queue' }, // equal frontiers: forward goes first
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B' },
      { type: 'enqueue', nodeId: 'B', structure: 'queue', fromNodeId: 'A' },
      { type: 'mark_visited', nodeId: 'A' },
      { type: 'dequeue', nodeId: 'B', structure: 'queue' },
      { type: 'visit_node', nodeId: 'B' },
      { type: 'relax_edge', edgeId: 'e1', source: 'B', target: 'A' },
      { type: 'relax_edge', edgeId: 'e2', source: 'B', target: 'C' }, // C is already known to the backward search: the searches meet
      { type: 'enqueue', nodeId: 'C', structure: 'queue', fromNodeId: 'B' },
      { type: 'mark_visited', nodeId: 'B' },
      { type: 'finish', result: { found: true, path: ['A', 'B', 'C'], hops: 2 } },
    ])
  })

  it('picks the route with fewer edges when two routes exist', () => {
    const g = undirected(['A', 'B', 'C', 'D', 'E', 'F'], [
      ['A', 'B'],
      ['B', 'F'], // 2 edges: A-B-F
      ['A', 'C'],
      ['C', 'D'],
      ['D', 'E'],
      ['E', 'F'], // 4 edges: A-C-D-E-F
    ])
    expect(result(search(g, 'A', 'F'))).toEqual({ found: true, path: ['A', 'B', 'F'], hops: 2 })
  })

  it('in a directed graph the backward search walks edges in reverse, so its relax_edge events are swapped', () => {
    const g = directed(['A', 'B', 'C', 'X', 'Y'], [
      ['A', 'B'], // e1
      ['B', 'C'], // e2
      ['A', 'X'], // e3
      ['A', 'Y'], // e4: the forward frontier (B, X, Y) is now larger than the backward one (C)
    ])
    const events = search(g, 'A', 'C')
    expect(result(events)).toEqual({ found: true, path: ['A', 'B', 'C'], hops: 2 })
    // e2 is stored B->C; the backward search walks it from C to B, so the event is swapped
    expect(events).toContainEqual({ type: 'relax_edge', edgeId: 'e2', source: 'C', target: 'B' })
    // and edge directions are respected: nothing leads out of C, so there is no way back to A
    expect(result(search(g, 'C', 'A'))).toEqual({ found: false, path: null, hops: null })
  })

  it('start equal to goal is a zero-edge path', () => {
    const g = undirected(['A', 'B'], [['A', 'B']])
    expect(result(search(g, 'A', 'A'))).toEqual({ found: true, path: ['A'], hops: 0 })
  })

  it('reports not found when the goal is unreachable', () => {
    const g = undirected(['A', 'B', 'C', 'D'], [
      ['A', 'B'],
      ['C', 'D'],
    ])
    expect(result(search(g, 'A', 'D'))).toEqual({ found: false, path: null, hops: null })
  })

  it('directly connected nodes are one edge apart', () => {
    const g = directed(['A', 'B', 'C'], [
      ['A', 'B'],
      ['B', 'C'],
    ])
    expect(result(search(g, 'A', 'B'))).toEqual({ found: true, path: ['A', 'B'], hops: 1 })
  })

  it('matches a plain BFS distance, with a valid path, on many random undirected graphs', () => {
    const rand = seededRandom(404)
    for (let trial = 0; trial < 60; trial++) {
      const { g, from, to } = randomCase(rand, false)
      const r = result(search(g, from, to))
      const expected = bfsDistance(g, from, to)
      expect(r.hops).toBe(expected)
      expect(r.found).toBe(expected !== null)
      if (r.path !== null) expect(isValidPath(g, r.path, from, to) && r.path.length - 1 === r.hops).toBe(true)
    }
  })

  it('matches a plain BFS distance, with a valid path, on many random directed graphs', () => {
    const rand = seededRandom(505)
    for (let trial = 0; trial < 60; trial++) {
      const { g, from, to } = randomCase(rand, true)
      const r = result(search(g, from, to))
      const expected = bfsDistance(g, from, to)
      expect(r.hops).toBe(expected)
      expect(r.found).toBe(expected !== null)
      if (r.path !== null) expect(isValidPath(g, r.path, from, to) && r.path.length - 1 === r.hops).toBe(true)
    }
  })

  it('visits far fewer nodes than a one-sided BFS on a deep branching tree', () => {
    const n = 1093 // a complete 3-ary tree, 7 levels deep
    const tree: Graph = {
      ...createGraph(),
      nodes: Array.from({ length: n }, (_, i) => ({ id: `n${i}` })),
      edges: Array.from({ length: n - 1 }, (_, i) => ({ id: `e${i + 1}`, source: `n${Math.floor(i / 3)}`, target: `n${i + 1}` })),
    }
    const goal = `n${n - 1}`
    const bidirectionalVisits = search(tree, 'n0', goal).filter((e) => e.type === 'visit_node').length
    let bfsVisits = 0
    for (const e of bfsAlgorithm.run(tree, { startNodeId: 'n0' })) {
      if (e.type !== 'visit_node') continue
      bfsVisits++
      if (e.nodeId === goal) break // BFS can stop once it has visited the goal
    }
    expect(result(search(tree, 'n0', goal)).hops).toBe(6)
    expect(bidirectionalVisits).toBeLessThan(bfsVisits / 4)
  })

  it('ignores edge weights: it minimises edges, not total weight', () => {
    const g: Graph = {
      ...createGraph({ weighted: true }),
      nodes: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
      edges: [
        { id: 'e1', source: 'A', target: 'B', weight: 1 },
        { id: 'e2', source: 'B', target: 'C', weight: 1 },
        { id: 'e3', source: 'A', target: 'C', weight: 100 }, // heavy, but only one edge
      ],
    }
    const events = search(g, 'A', 'C')
    expect(result(events)).toEqual({ found: true, path: ['A', 'C'], hops: 1 })
    expect(events.some((e) => e.type === 'relax_edge' && e.weight === 100)).toBe(true) // weights are still reported
  })

  it('handles a 20,000-node chain without overflowing the call stack (it is iterative)', () => {
    const n = 20000
    const g: Graph = {
      ...createGraph(),
      nodes: Array.from({ length: n }, (_, i) => ({ id: `n${i}` })),
      edges: Array.from({ length: n - 1 }, (_, i) => ({ id: `e${i}`, source: `n${i}`, target: `n${i + 1}` })),
    }
    const r = result(search(g, 'n0', `n${n - 1}`))
    expect(r.hops).toBe(n - 1)
    expect(r.path).toHaveLength(n)
  })

  it('requires a start node and a goal node, and no particular graph type', () => {
    expect(bidirectionalSearchAlgorithm.requirements).toEqual({ startNode: true, goalNode: true })
    expect(bidirectionalSearchAlgorithm.category).toBe('shortest-path')
    expect(checkRequirements(bidirectionalSearchAlgorithm, createGraph())).toEqual(['Requires a start node.', 'Requires a goal node.'])
  })

  it('throws a clear error when the start or goal node is not in the graph', () => {
    const g = undirected(['A', 'B'], [['A', 'B']])
    expect(() => search(g, 'Z', 'B')).toThrow(/start node/)
    expect(() => search(g, 'A', 'Z')).toThrow(/goal node/)
  })
})

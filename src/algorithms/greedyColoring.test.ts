import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { greedyColoringAlgorithm } from './greedyColoring'

function graphOf(ids: string[], edges: [string, string][], directed = false): Graph {
  return {
    ...createGraph({ directed }),
    nodes: ids.map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target })),
  }
}

interface ColoringResult {
  found: boolean
  colorCount: number | null
  colors: Record<string, number> | null
  order: string[] | null
  reason?: string
}
function result(events: AlgorithmEvent[]): ColoringResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as ColoringResult
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return Math.floor(s / 65536) % n // the high bits: the low bits of this generator repeat in very short cycles
  }
}

/** Random multigraph on 8 nodes (no self-loops): parallel and reversed edges happen by chance. */
function randomGraph(rand: (n: number) => number, directed: boolean): Graph {
  const ids = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
  const edges: [string, string][] = []
  for (let k = 3 + rand(18); k > 0; k--) {
    const a = rand(8)
    const b = (a + 1 + rand(7)) % 8 // never the same node
    edges.push([ids[a], ids[b]])
  }
  return graphOf(ids, edges, directed)
}

/** Every adjacent pair must have different colors (direction ignored). */
function isProper(g: Graph, colors: Record<string, number>): boolean {
  return g.edges.every((e) => e.source === e.target || colors[e.source] !== colors[e.target])
}

const distinctNeighbors = (g: Graph, id: string) =>
  new Set(g.edges.flatMap((e) => (e.source === id && e.target !== id ? [e.target] : e.target === id && e.source !== id ? [e.source] : []))).size

describe('Greedy coloring (Welsh-Powell)', () => {
  it('emits the exact documented events: most connected node first, each checking the neighbors already colored', () => {
    const g = graphOf(['A', 'B', 'C'], [
      ['A', 'B'], // e1
      ['B', 'C'], // e2
    ])
    expect(greedyColoringAlgorithm.run(g)).toEqual([
      // B has the most neighbors (2), so it goes first and takes color 1
      { type: 'visit_node', nodeId: 'B' },
      { type: 'color_node', nodeId: 'B', color: 1, previousColor: null },
      { type: 'mark_visited', nodeId: 'B' },
      // A looks at B (colored), so it cannot use color 1
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B' },
      { type: 'color_node', nodeId: 'A', color: 2, previousColor: null },
      { type: 'mark_visited', nodeId: 'A' },
      // C also only touches B, so it reuses color 2
      { type: 'visit_node', nodeId: 'C' },
      { type: 'relax_edge', edgeId: 'e2', source: 'C', target: 'B' },
      { type: 'color_node', nodeId: 'C', color: 2, previousColor: null },
      { type: 'mark_visited', nodeId: 'C' },
      { type: 'finish', result: { found: true, colorCount: 2, colors: { A: 2, B: 1, C: 2 }, order: ['B', 'A', 'C'] } },
    ])
  })

  it('always gives a proper coloring using at most max-degree + 1 colors, on many random directed and undirected multigraphs', () => {
    const rand = seededRandom(3001)
    for (let trial = 0; trial < 100; trial++) {
      const g = randomGraph(rand, trial % 2 === 0)
      const r = result(greedyColoringAlgorithm.run(g))
      expect(r.found).toBe(true)
      expect(isProper(g, r.colors ?? {})).toBe(true)
      const maxDegree = Math.max(0, ...g.nodes.map((n) => distinctNeighbors(g, n.id)))
      expect(r.colorCount).toBeLessThanOrEqual(maxDegree + 1)
      expect(r.colorCount).toBe(Math.max(...Object.values(r.colors ?? {})))
    }
  })

  it('visits nodes from the most connected to the least (ties in graph order), and only looks at neighbors that already have a color', () => {
    const rand = seededRandom(3102)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomGraph(rand, false)
      const events = greedyColoringAlgorithm.run(g)
      const order = events.flatMap((e) => (e.type === 'visit_node' ? [e.nodeId] : []))
      expect(order).toHaveLength(g.nodes.length)
      for (let i = 1; i < order.length; i++) {
        const [before, after] = [distinctNeighbors(g, order[i - 1]), distinctNeighbors(g, order[i])]
        expect(before).toBeGreaterThanOrEqual(after)
        if (before === after) expect(g.nodes.findIndex((n) => n.id === order[i - 1])).toBeLessThan(g.nodes.findIndex((n) => n.id === order[i]))
      }
      const colored = new Set<string>()
      for (const event of events) {
        if (event.type === 'relax_edge') expect(colored.has(event.target)).toBe(true)
        if (event.type === 'color_node') colored.add(event.nodeId)
      }
    }
  })

  it('colors complete graphs, odd cycles, stars and edgeless graphs the way theory says', () => {
    const k5 = graphOf(['A', 'B', 'C', 'D', 'E'], ['A', 'B', 'C', 'D', 'E'].flatMap((a, i) => ['A', 'B', 'C', 'D', 'E'].slice(i + 1).map((b): [string, string] => [a, b])))
    expect(result(greedyColoringAlgorithm.run(k5)).colorCount).toBe(5)
    const c5 = graphOf(['A', 'B', 'C', 'D', 'E'], [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'A']])
    expect(result(greedyColoringAlgorithm.run(c5)).colorCount).toBe(3)
    const star = graphOf(['H', 'A', 'B', 'C', 'D'], [['H', 'A'], ['H', 'B'], ['H', 'C'], ['H', 'D']])
    expect(result(greedyColoringAlgorithm.run(star)).colorCount).toBe(2)
    expect(result(greedyColoringAlgorithm.run(graphOf(['A', 'B', 'C'], []))).colors).toEqual({ A: 1, B: 1, C: 1 })
  })

  it('is not always optimal: on a bipartite crown graph a bad order costs a third color', () => {
    // a1, a2, a3 vs b1, b2, b3, with every a_i joined to every b_j except its own partner: two colors would do.
    const crown = graphOf(['a1', 'b1', 'a2', 'b2', 'a3', 'b3'], [
      ['a1', 'b2'], ['a1', 'b3'], ['a2', 'b1'], ['a2', 'b3'], ['a3', 'b1'], ['a3', 'b2'],
    ])
    const r = result(greedyColoringAlgorithm.run(crown))
    expect(isProper(crown, r.colors ?? {})).toBe(true)
    expect(r.colorCount).toBe(3)
  })

  it('reports why a graph with a self-loop cannot be colored, and does nothing else', () => {
    const g = graphOf(['A', 'B'], [['A', 'B'], ['B', 'B']])
    const events = greedyColoringAlgorithm.run(g)
    expect(events).toHaveLength(1)
    expect(result(events)).toMatchObject({ found: false, colorCount: null, colors: null, reason: 'no proper coloring exists because node B has an edge to itself' })
  })

  it('handles an empty graph and gives parallel edges no extra weight', () => {
    expect(greedyColoringAlgorithm.run(graphOf([], []))).toEqual([
      { type: 'finish', result: { found: true, colorCount: 0, colors: {}, order: [] } },
    ])
    const doubled = graphOf(['A', 'B'], [['A', 'B'], ['B', 'A'], ['A', 'B']], true)
    const events = greedyColoringAlgorithm.run(doubled)
    expect(result(events).colorCount).toBe(2)
    expect(events.filter((e) => e.type === 'relax_edge')).toHaveLength(1) // one adjacency, looked at once
  })

  it('handles a 20,000-node path (it is a single pass, nothing recursive)', () => {
    const n = 20000
    const g: Graph = {
      ...createGraph(),
      nodes: Array.from({ length: n }, (_, i) => ({ id: `v${i}` })),
      edges: Array.from({ length: n - 1 }, (_, i) => ({ id: `e${i + 1}`, source: `v${i}`, target: `v${i + 1}` })),
    }
    const r = result(greedyColoringAlgorithm.run(g))
    expect(r.found).toBe(true)
    expect(isProper(g, r.colors ?? {})).toBe(true)
    expect(r.colorCount).toBeLessThanOrEqual(3) // a path needs 2; this order can cost a third
  })

  it('needs nothing from the graph: it runs on directed and undirected graphs alike', () => {
    expect(greedyColoringAlgorithm.requirements).toEqual({})
    expect(greedyColoringAlgorithm.category).toBe('coloring')
    expect(checkRequirements(greedyColoringAlgorithm, graphOf(['A'], []))).toEqual([])
    expect(checkRequirements(greedyColoringAlgorithm, graphOf(['A'], [], true))).toEqual([])
  })
})

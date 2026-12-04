import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { exactColoringAlgorithm } from './exactColoring'
import { greedyColoringAlgorithm } from './greedyColoring'

function graphOf(ids: string[], edges: [string, string][], directed = false): Graph {
  return {
    ...createGraph({ directed }),
    nodes: ids.map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target })),
  }
}

interface ExactResult {
  found: boolean
  colorCount: number | null
  colors: Record<string, number> | null
  optimal: boolean
  steps: number
  lowerBound: number
  reason?: string
}
function result(events: AlgorithmEvent[]): ExactResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as ExactResult
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return Math.floor(s / 65536) % n // the high bits: the low bits of this generator repeat in very short cycles
  }
}

/** Random multigraph on `size` nodes (no self-loops): parallel and reversed edges happen by chance. */
function randomGraph(rand: (n: number) => number, size: number, edgeCount: number, directed: boolean): Graph {
  const ids = Array.from({ length: size }, (_, i) => `n${i}`)
  const edges: [string, string][] = []
  for (let k = 0; k < edgeCount; k++) {
    const a = rand(size)
    edges.push([ids[a], ids[(a + 1 + rand(size - 1)) % size]])
  }
  return graphOf(ids, edges, directed)
}

const isProper = (g: Graph, colors: Record<string, number>) => g.edges.every((e) => e.source === e.target || colors[e.source] !== colors[e.target])

/** Independent reference: is there ANY proper coloring with k colors? (Backtracking over every assignment.) */
function colorableWith(g: Graph, k: number): boolean {
  const ids = g.nodes.map((n) => n.id)
  const assigned = new Map<string, number>()
  const place = (index: number): boolean => {
    if (index === ids.length) return true
    for (let c = 1; c <= k; c++) {
      const clash = g.edges.some((e) => (e.source === ids[index] && assigned.get(e.target) === c) || (e.target === ids[index] && assigned.get(e.source) === c))
      if (clash) continue
      assigned.set(ids[index], c)
      if (place(index + 1)) return true
      assigned.delete(ids[index])
    }
    return false
  }
  return place(0)
}

function chromaticNumber(g: Graph): number {
  for (let k = 1; k <= g.nodes.length; k++) if (colorableWith(g, k)) return k
  return 0
}

const cycle = (n: number) => graphOf(Array.from({ length: n }, (_, i) => `c${i}`), Array.from({ length: n }, (_, i): [string, string] => [`c${i}`, `c${(i + 1) % n}`]))

/** The Petersen graph: an outer 5-cycle, an inner pentagram, and five spokes. Its chromatic number is 3. */
function petersen(): Graph {
  const outer = [0, 1, 2, 3, 4].map((i) => `O${i}`)
  const inner = [0, 1, 2, 3, 4].map((i) => `I${i}`)
  const edges: [string, string][] = [
    ...outer.map((o, i): [string, string] => [o, outer[(i + 1) % 5]]),
    ...outer.map((o, i): [string, string] => [o, inner[i]]),
    ...inner.map((v, i): [string, string] => [v, inner[(i + 2) % 5]]),
  ]
  return graphOf([...outer, ...inner], edges)
}

/** The Groetzsch graph: a triangle-free graph (so a clique bound only proves 2) that needs 4 colors. */
function groetzsch(): Graph {
  const v = [0, 1, 2, 3, 4].map((i) => `v${i}`)
  const u = [0, 1, 2, 3, 4].map((i) => `u${i}`)
  const edges: [string, string][] = [
    ...v.map((x, i): [string, string] => [x, v[(i + 1) % 5]]),
    ...u.flatMap((x, i): [string, string][] => [[x, v[(i + 4) % 5]], [x, v[(i + 1) % 5]]]),
    ...u.map((x): [string, string] => [x, 'w']),
  ]
  return graphOf([...v, ...u, 'w'], edges)
}

describe('Exact coloring (DSATUR backtracking)', () => {
  it('emits the exact documented events: the most constrained node first, stopping at the clique lower bound', () => {
    const g = graphOf(['A', 'B', 'C'], [
      ['A', 'B'],
      ['B', 'C'],
    ])
    expect(exactColoringAlgorithm.run(g)).toEqual([
      { type: 'color_node', nodeId: 'B', color: 1, previousColor: null }, // B has the most neighbors
      { type: 'color_node', nodeId: 'A', color: 2, previousColor: null }, // A and C each see color 1 on B
      { type: 'color_node', nodeId: 'C', color: 2, previousColor: null },
      // 2 colors equals the lower bound (the edge A-B is a clique of 2), so no search for better is needed
      { type: 'finish', result: { found: true, colorCount: 2, colors: { A: 2, B: 1, C: 2 }, optimal: true, steps: 3, lowerBound: 2 } },
    ])
  })

  it('finds the true chromatic number, checked against a brute-force search, on many random small multigraphs', () => {
    const rand = seededRandom(4001)
    for (let trial = 0; trial < 60; trial++) {
      const g = randomGraph(rand, 6, 3 + rand(10), trial % 2 === 0)
      const r = result(exactColoringAlgorithm.run(g))
      expect(r.optimal).toBe(true)
      expect(r.colorCount).toBe(chromaticNumber(g))
    }
  })

  it('gets the textbook cases right: complete graphs, even and odd cycles, Petersen, and the triangle-free Groetzsch graph', () => {
    const k5 = graphOf(['A', 'B', 'C', 'D', 'E'], ['A', 'B', 'C', 'D', 'E'].flatMap((a, i) => ['A', 'B', 'C', 'D', 'E'].slice(i + 1).map((b): [string, string] => [a, b])))
    expect(result(exactColoringAlgorithm.run(k5))).toMatchObject({ colorCount: 5, optimal: true })
    expect(result(exactColoringAlgorithm.run(cycle(6)))).toMatchObject({ colorCount: 2, optimal: true })
    expect(result(exactColoringAlgorithm.run(cycle(7)))).toMatchObject({ colorCount: 3, optimal: true })
    expect(result(exactColoringAlgorithm.run(petersen()))).toMatchObject({ colorCount: 3, optimal: true })

    const grotzsch = groetzsch()
    expect(grotzsch.nodes).toHaveLength(11)
    expect(grotzsch.edges).toHaveLength(20)
    expect(colorableWith(grotzsch, 3)).toBe(false) // the independent check: no 3-coloring exists
    expect(colorableWith(grotzsch, 4)).toBe(true)
    const r = result(exactColoringAlgorithm.run(grotzsch))
    expect(r).toMatchObject({ colorCount: 4, optimal: true, lowerBound: 2 }) // the clique bound only proves 2, so the search had to do the work
    expect(r.steps).toBeGreaterThan(11)
  })

  it('always returns a proper, gap-free coloring that is never worse than greedy and never below the lower bound', () => {
    const rand = seededRandom(4102)
    for (let trial = 0; trial < 100; trial++) {
      const g = randomGraph(rand, 10, 5 + rand(25), trial % 2 === 0)
      const r = result(exactColoringAlgorithm.run(g))
      const colors = r.colors ?? {}
      expect(isProper(g, colors)).toBe(true)
      const used = [...new Set(Object.values(colors))].sort((a, b) => a - b)
      expect(used).toEqual(used.map((_, i) => i + 1)) // 1, 2, ..., k with no gaps
      expect(r.colorCount).toBe(used.length)
      expect(r.colorCount).toBeLessThanOrEqual(result(greedyColoringAlgorithm.run(g)).colorCount ?? 0)
      expect(r.colorCount).toBeGreaterThanOrEqual(r.lowerBound)
    }
  })

  it('beats greedy where greedy is wasteful: the bipartite crown graph needs only 2 colors', () => {
    const crown = graphOf(['a1', 'b1', 'a2', 'b2', 'a3', 'b3'], [
      ['a1', 'b2'], ['a1', 'b3'], ['a2', 'b1'], ['a2', 'b3'], ['a3', 'b1'], ['a3', 'b2'],
    ])
    expect(result(greedyColoringAlgorithm.run(crown)).colorCount).toBe(3)
    expect(result(exactColoringAlgorithm.run(crown))).toMatchObject({ colorCount: 2, optimal: true })
  })

  it('keeps its events consistent: every change continues from the node\'s current color, and the end state is the reported coloring', () => {
    const rand = seededRandom(4203)
    let sawBacktracking = false
    for (let trial = 0; trial < 40; trial++) {
      const g = randomGraph(rand, 8, 6 + rand(14), false)
      const events = exactColoringAlgorithm.run(g)
      const current = new Map<string, number>()
      for (const event of events) {
        if (event.type !== 'color_node') continue
        expect(event.previousColor).toBe(current.get(event.nodeId) ?? null)
        if (event.color === null) {
          current.delete(event.nodeId)
          sawBacktracking = true
        } else {
          current.set(event.nodeId, event.color)
        }
      }
      expect(Object.fromEntries(current)).toEqual(result(events).colors)
    }
    expect(sawBacktracking).toBe(true) // the sample really needed to back up
  })

  it('reports why a graph with a self-loop cannot be colored, and does nothing else', () => {
    const g = graphOf(['A', 'B'], [['A', 'A'], ['A', 'B']])
    const events = exactColoringAlgorithm.run(g)
    expect(events).toHaveLength(1)
    expect(result(events)).toMatchObject({ found: false, colorCount: null, colors: null, reason: 'no proper coloring exists because node A has an edge to itself' })
  })

  it('handles an empty graph, a graph with no edges, and edges that repeat or point both ways', () => {
    expect(result(exactColoringAlgorithm.run(graphOf([], [])))).toMatchObject({ colorCount: 0, optimal: true })
    expect(result(exactColoringAlgorithm.run(graphOf(['A', 'B', 'C'], [])))).toMatchObject({ colorCount: 1, colors: { A: 1, B: 1, C: 1 }, optimal: true })
    const messy = graphOf(['A', 'B', 'C'], [['A', 'B'], ['B', 'A'], ['A', 'B'], ['B', 'C'], ['C', 'A']], true)
    expect(result(exactColoringAlgorithm.run(messy))).toMatchObject({ colorCount: 3, optimal: true }) // a triangle, whatever the directions
  })

  it('stops at its step limit on a hard graph, says so, and still returns a valid coloring', () => {
    const rand = seededRandom(4304)
    const ids = Array.from({ length: 60 }, (_, i) => `n${i}`)
    const edges: [string, string][] = []
    for (let i = 0; i < 60; i++) for (let j = i + 1; j < 60; j++) if (rand(2) === 0) edges.push([ids[i], ids[j]])
    const g = graphOf(ids, edges)
    const r = result(exactColoringAlgorithm.run(g))
    expect(r.optimal).toBe(false)
    expect(r.steps).toBe(60 + 20000)
    expect(r.reason).toMatch(/^stopped after 20060 steps without proving that \d+ colors is the fewest$/)
    expect(isProper(g, r.colors ?? {})).toBe(true)
    expect(r.colorCount).toBeGreaterThan(r.lowerBound)
  })

  it('handles a long path without overflowing the call stack (the search is iterative)', () => {
    const n = 2000
    const g: Graph = {
      ...createGraph(),
      nodes: Array.from({ length: n }, (_, i) => ({ id: `v${i}` })),
      edges: Array.from({ length: n - 1 }, (_, i) => ({ id: `e${i + 1}`, source: `v${i}`, target: `v${i + 1}` })),
    }
    expect(result(exactColoringAlgorithm.run(g))).toMatchObject({ colorCount: 2, optimal: true })
  })

  it('needs nothing from the graph: it runs on directed and undirected graphs alike', () => {
    expect(exactColoringAlgorithm.requirements).toEqual({})
    expect(exactColoringAlgorithm.category).toBe('coloring')
    expect(checkRequirements(exactColoringAlgorithm, graphOf(['A'], []))).toEqual([])
    expect(checkRequirements(exactColoringAlgorithm, graphOf(['A'], [], true))).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent, RankUpdateEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { pageRankAlgorithm } from './pageRank'

const DAMPING = 0.85

function graphOf(ids: string[], edges: [string, string][], directed = true): Graph {
  return {
    ...createGraph({ directed }),
    nodes: ids.map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target })),
  }
}

interface PageRankResult {
  ranks: Record<string, number>
  order: string[]
  iterations: number
  converged: boolean
  damping: number
  tolerance: number
}
function result(events: AlgorithmEvent[]): PageRankResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as PageRankResult
}
const passes = (events: AlgorithmEvent[]) => events.filter((e): e is RankUpdateEvent => e.type === 'rank_update')

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return Math.floor(s / 65536) % n // the high bits: the low bits of this generator repeat in very short cycles
  }
}

/** Random multigraph on 6 nodes: self-loops, parallel edges and dangling nodes all happen by chance. */
function randomGraph(rand: (n: number) => number, directed: boolean): Graph {
  const ids = ['A', 'B', 'C', 'D', 'E', 'F']
  const edges: [string, string][] = []
  for (let k = 2 + rand(11); k > 0; k--) edges.push([ids[rand(6)], ids[rand(6)]])
  return graphOf(ids, edges, directed)
}

/**
 * Independent reference: solve the PageRank equations directly instead of iterating.
 * r = (1-d)/n + d * (G r), where G sends each node's score equally along its links,
 * or equally to every node when it has none. That is the linear system (I - d G) r = (1-d)/n.
 */
function referenceRanks(g: Graph): number[] {
  const n = g.nodes.length
  const index = new Map(g.nodes.map((node, i) => [node.id, i]))
  const links: [number, number][] = []
  for (const e of g.edges) {
    const a = index.get(e.source) ?? 0
    const b = index.get(e.target) ?? 0
    links.push([a, b])
    if (!g.directed && a !== b) links.push([b, a])
  }
  const out = new Array<number>(n).fill(0)
  for (const [from] of links) out[from]++
  const a: number[][] = Array.from({ length: n }, (_, v) => Array.from({ length: n }, (_, u) => (v === u ? 1 : 0)))
  const b = new Array<number>(n).fill((1 - DAMPING) / n)
  for (let u = 0; u < n; u++) if (out[u] === 0) for (let v = 0; v < n; v++) a[v][u] -= DAMPING / n
  for (const [from, to] of links) a[to][from] -= DAMPING / out[from]
  // Gaussian elimination with partial pivoting
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let row = col + 1; row < n; row++) if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row
    ;[a[col], a[pivot]] = [a[pivot], a[col]]
    ;[b[col], b[pivot]] = [b[pivot], b[col]]
    for (let row = col + 1; row < n; row++) {
      const factor = a[row][col] / a[col][col]
      for (let k = col; k < n; k++) a[row][k] -= factor * a[col][k]
      b[row] -= factor * b[col]
    }
  }
  const r = new Array<number>(n).fill(0)
  for (let row = n - 1; row >= 0; row--) {
    let rest = b[row]
    for (let k = row + 1; k < n; k++) rest -= a[row][k] * r[k]
    r[row] = rest / a[row][row]
  }
  return r
}

describe('PageRank', () => {
  it('emits the documented events: the equal start, then one pass per round until the scores settle', () => {
    // A -> B -> C -> A: every node is equally important, so the very first pass changes nothing.
    const g = graphOf(['A', 'B', 'C'], [['A', 'B'], ['B', 'C'], ['C', 'A']])
    const events = pageRankAlgorithm.run(g)
    expect(events.map((e) => e.type)).toEqual(['rank_update', 'rank_update', 'finish'])
    const [start, first] = passes(events)
    expect(start).toMatchObject({ iteration: 0, nodeIds: ['A', 'B', 'C'], change: null, settled: false })
    start.ranks.forEach((r) => expect(r).toBeCloseTo(1 / 3, 12))
    expect(first).toMatchObject({ iteration: 1, nodeIds: ['A', 'B', 'C'], settled: true })
    expect(first.change).toBeLessThan(1e-12)
    first.ranks.forEach((r) => expect(r).toBeCloseTo(1 / 3, 12))
    expect(result(events)).toMatchObject({ order: ['A', 'B', 'C'], iterations: 1, converged: true, damping: 0.85, tolerance: 1e-6 })
  })

  it('matches a value worked out by hand: with a single link A -> B (B has no outgoing links), the scores are 0.3509 and 0.6491', () => {
    // r_A = 0.075 + 0.425 r_B and r_A + r_B = 1, so r_A = 0.5 / 1.425.
    const r = result(pageRankAlgorithm.run(graphOf(['A', 'B'], [['A', 'B']]))).ranks
    expect(r.A).toBeCloseTo(0.5 / 1.425, 4)
    expect(r.B).toBeCloseTo(1 - 0.5 / 1.425, 4)
    // and the first pass, by hand: base = 0.075 + 0.85 * 0.5 / 2 = 0.2875, so A = 0.2875 and B = 0.2875 + 0.85 * 0.5 = 0.7125
    const first = passes(pageRankAlgorithm.run(graphOf(['A', 'B'], [['A', 'B']])))[1]
    expect(first.ranks[0]).toBeCloseTo(0.2875, 12)
    expect(first.ranks[1]).toBeCloseTo(0.7125, 12)
    expect(first.change).toBeCloseTo(0.425, 12)
  })

  it('agrees with a direct solution of the PageRank equations on many random directed and undirected multigraphs', () => {
    const rand = seededRandom(5001)
    for (let trial = 0; trial < 60; trial++) {
      const g = randomGraph(rand, trial % 2 === 0)
      const r = result(pageRankAlgorithm.run(g))
      expect(r.converged).toBe(true)
      const expected = referenceRanks(g)
      g.nodes.forEach((node, i) => expect(r.ranks[node.id]).toBeCloseTo(expected[i], 4))
    }
  })

  it('keeps the scores positive and adding up to 1 on every pass, and each pass shrinks the change by at least the damping factor', () => {
    const rand = seededRandom(5102)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomGraph(rand, trial % 2 === 0)
      const events = passes(pageRankAlgorithm.run(g))
      for (const pass of events) {
        expect(pass.ranks.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
        pass.ranks.forEach((r) => expect(r).toBeGreaterThan(0))
      }
      for (let i = 2; i < events.length; i++) {
        expect(events[i].change ?? Infinity).toBeLessThanOrEqual(DAMPING * (events[i - 1].change ?? 0) + 1e-12)
      }
      expect(events.length).toBeLessThanOrEqual(1 + 100)
    }
  })

  it('ranks by incoming links: a hub that everyone links to wins and equal leaves tie; a symmetric cycle is flat', () => {
    const star = graphOf(['H', 'L1', 'L2', 'L3'], [['L1', 'H'], ['L2', 'H'], ['L3', 'H']])
    const s = result(pageRankAlgorithm.run(star))
    expect(s.order[0]).toBe('H')
    expect(s.ranks.L1).toBeCloseTo(s.ranks.L2, 12)
    expect(s.ranks.L2).toBeCloseTo(s.ranks.L3, 12)
    expect(s.ranks.H).toBeGreaterThan(s.ranks.L1)
    const ring = graphOf(['A', 'B', 'C', 'D'], [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']], false)
    const flat = result(pageRankAlgorithm.run(ring)).ranks
    for (const id of ['A', 'B', 'C', 'D']) expect(flat[id]).toBeCloseTo(0.25, 9)
  })

  it('treats an undirected edge as a link both ways, and parallel edges as separate links', () => {
    const undirected = result(pageRankAlgorithm.run(graphOf(['A', 'B'], [['A', 'B']], false))).ranks
    const bothWays = result(pageRankAlgorithm.run(graphOf(['A', 'B'], [['A', 'B'], ['B', 'A']], true))).ranks
    expect(undirected.A).toBeCloseTo(bothWays.A, 12)
    expect(undirected.B).toBeCloseTo(bothWays.B, 12)
    expect(undirected.A).toBeCloseTo(0.5, 9)
    // a link counted twice carries twice the share: A sends 2/3 of its score to B and 1/3 to C
    const doubled = result(pageRankAlgorithm.run(graphOf(['A', 'B', 'C'], [['A', 'B'], ['A', 'B'], ['A', 'C']]))).ranks
    expect(doubled.B).toBeGreaterThan(doubled.C)
    const expected = referenceRanks(graphOf(['A', 'B', 'C'], [['A', 'B'], ['A', 'B'], ['A', 'C']]))
    expect(doubled.B).toBeCloseTo(expected[1], 4)
  })

  it('counts a self-loop as one link back to the same node, and ignores weights', () => {
    const looped = graphOf(['A', 'B'], [['A', 'A'], ['A', 'B']])
    const r = result(pageRankAlgorithm.run(looped)).ranks
    const expected = referenceRanks(looped)
    expect(r.A).toBeCloseTo(expected[0], 4)
    expect(r.B).toBeCloseTo(expected[1], 4)

    const plain = graphOf(['A', 'B', 'C'], [['A', 'B'], ['B', 'C'], ['A', 'C']])
    const weighted: Graph = { ...plain, weighted: true, edges: plain.edges.map((e, i) => ({ ...e, weight: 10 * (i + 1) })) }
    const withWeights = result(pageRankAlgorithm.run(weighted)).ranks
    const without = result(pageRankAlgorithm.run(plain)).ranks
    for (const id of ['A', 'B', 'C']) expect(withWeights[id]).toBeCloseTo(without[id], 12)
  })

  it('handles an empty graph, and a graph with no links at all (every node dangling, so every score stays equal)', () => {
    expect(pageRankAlgorithm.run(graphOf([], []))).toEqual([
      { type: 'finish', result: { ranks: {}, order: [], iterations: 0, converged: true, damping: 0.85, tolerance: 1e-6 } },
    ])
    const events = pageRankAlgorithm.run(graphOf(['A', 'B', 'C', 'D'], []))
    const r = result(events)
    expect(r.iterations).toBe(1)
    for (const id of ['A', 'B', 'C', 'D']) expect(r.ranks[id]).toBeCloseTo(0.25, 12)
    expect(r.order).toEqual(['A', 'B', 'C', 'D']) // ties keep graph order
  })

  it('keeps its events consistent: passes number 0, 1, 2, ...; each change is the real difference from the pass before; the result is the last pass', () => {
    const rand = seededRandom(5203)
    for (let trial = 0; trial < 20; trial++) {
      const g = randomGraph(rand, trial % 2 === 0)
      const events = pageRankAlgorithm.run(g)
      const ps = passes(events)
      ps.forEach((p, i) => {
        expect(p.iteration).toBe(i)
        expect(p.nodeIds).toEqual(g.nodes.map((n) => n.id))
        expect(p.settled).toBe(i === ps.length - 1) // only the last pass is settled
      })
      for (let i = 1; i < ps.length; i++) {
        const diff = ps[i].ranks.reduce((sum, r, k) => sum + Math.abs(r - ps[i - 1].ranks[k]), 0)
        expect(ps[i].change).toBeCloseTo(diff, 12)
      }
      const r = result(events)
      g.nodes.forEach((node, k) => expect(r.ranks[node.id]).toBe(ps[ps.length - 1].ranks[k]))
      expect(r.iterations).toBe(ps.length - 1)
      expect(r.order.map((id) => r.ranks[id])).toEqual([...r.order.map((id) => r.ranks[id])].sort((a, b) => b - a))
    }
  })

  it('stays fast on a 2,000-node graph with 6,000 random links', () => {
    const rand = seededRandom(5304)
    const n = 2000
    const ids = Array.from({ length: n }, (_, i) => `v${i}`)
    const edges: [string, string][] = Array.from({ length: 6000 }, () => [ids[rand(n)], ids[rand(n)]])
    const events = pageRankAlgorithm.run(graphOf(ids, edges))
    const r = result(events)
    expect(r.converged).toBe(true)
    expect(Object.values(r.ranks).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
  })

  it('needs nothing from the graph: it runs on directed and undirected graphs alike', () => {
    expect(pageRankAlgorithm.requirements).toEqual({})
    expect(pageRankAlgorithm.category).toBe('ranking')
    expect(checkRequirements(pageRankAlgorithm, graphOf(['A'], []))).toEqual([])
    expect(checkRequirements(pageRankAlgorithm, graphOf(['A'], [], false))).toEqual([])
  })
})

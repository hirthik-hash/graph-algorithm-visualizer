import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { labelPropagationAlgorithm } from './labelPropagation'
import { louvainAlgorithm } from './louvain'

function graphOf(ids: string[], edges: [string, string][], directed = false): Graph {
  return {
    ...createGraph({ directed }),
    nodes: ids.map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target })),
  }
}

interface LouvainResult {
  communities: Record<string, number>
  groups: string[][]
  communityCount: number
  modularity: number
  moves: number
  moveSizes: number[]
  levels: number
  converged: boolean
  reason?: string
}
function result(events: AlgorithmEvent[]): LouvainResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as LouvainResult
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return Math.floor(s / 65536) % n // the high bits: the low bits of this generator repeat in very short cycles
  }
}

/** Random multigraph: parallel edges and self-loops happen by chance. */
function randomGraph(rand: (n: number) => number, size: number, edgeCount: number, directed: boolean): Graph {
  const ids = Array.from({ length: size }, (_, i) => `n${i}`)
  const edges: [string, string][] = Array.from({ length: edgeCount }, () => [ids[rand(size)], ids[rand(size)]])
  return graphOf(ids, edges, directed)
}

const clique = (prefix: string, size: number): [string, string][] => {
  const out: [string, string][] = []
  for (let i = 1; i <= size; i++) for (let j = i + 1; j <= size; j++) out.push([`${prefix}${i}`, `${prefix}${j}`])
  return out
}
const names = (prefix: string, size: number) => Array.from({ length: size }, (_, i) => `${prefix}${i + 1}`)

/** Independent reference: the matrix form of modularity. */
function matrixModularity(g: Graph, labels: Record<string, number>): number {
  const ids = g.nodes.map((n) => n.id)
  const index = new Map(ids.map((id, i) => [id, i]))
  const n = ids.length
  const a: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (const e of g.edges) {
    const i = index.get(e.source) ?? 0
    const j = index.get(e.target) ?? 0
    if (i === j) a[i][i] += 2
    else {
      a[i][j] += 1
      a[j][i] += 1
    }
  }
  const k = a.map((row) => row.reduce((sum, value) => sum + value, 0))
  const twoM = k.reduce((sum, value) => sum + value, 0)
  if (twoM === 0) return 0
  let q = 0
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (labels[ids[i]] === labels[ids[j]]) q += a[i][j] - (k[i] * k[j]) / twoM
  return q / twoM
}

/** Zachary's karate club: 34 members, 78 friendships (the standard edge list). */
function karateClub(): Graph {
  const lists: [number, number[]][] = [
    [1, [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 18, 20, 22, 32]], [2, [3, 4, 8, 14, 18, 20, 22, 31]], [3, [4, 8, 9, 10, 14, 28, 29, 33]],
    [4, [8, 13, 14]], [5, [7, 11]], [6, [7, 11, 17]], [7, [17]], [9, [31, 33, 34]], [10, [34]], [14, [34]], [15, [33, 34]], [16, [33, 34]],
    [19, [33, 34]], [20, [34]], [21, [33, 34]], [23, [33, 34]], [24, [26, 28, 30, 33, 34]], [25, [26, 28, 32]], [26, [32]], [27, [30, 34]],
    [28, [34]], [29, [32, 34]], [30, [33, 34]], [31, [33, 34]], [32, [33, 34]], [33, [34]],
  ]
  const edges = lists.flatMap(([a, bs]) => bs.map((b): [string, string] => [`k${a}`, `k${b}`]))
  return graphOf(names('k', 34), edges)
}

describe('Louvain community detection', () => {
  it('emits the exact documented events: every node alone, the moves, then the renumbering', () => {
    const g = graphOf(['A', 'B', 'C'], [['A', 'B'], ['B', 'C']])
    expect(louvainAlgorithm.run(g)).toEqual([
      { type: 'assign_community', nodeId: 'A', community: 1, previousCommunity: null },
      { type: 'assign_community', nodeId: 'B', community: 2, previousCommunity: null },
      { type: 'assign_community', nodeId: 'C', community: 3, previousCommunity: null },
      // A joins B (a gain of 0.25 / 2 per 2m^2), B stays (joining C would be a tie), C then joins the pair
      { type: 'assign_community', nodeId: 'A', community: 2, previousCommunity: 1 },
      { type: 'assign_community', nodeId: 'C', community: 2, previousCommunity: 3 },
      // no further move helps; community 2 is renumbered to 1
      { type: 'assign_community', nodeId: 'A', community: 1, previousCommunity: 2 },
      { type: 'assign_community', nodeId: 'B', community: 1, previousCommunity: 2 },
      { type: 'assign_community', nodeId: 'C', community: 1, previousCommunity: 2 },
      {
        type: 'finish',
        result: { communities: { A: 1, B: 1, C: 1 }, groups: [['A', 'B', 'C']], communityCount: 1, modularity: 0, moves: 2, moveSizes: [1, 1], levels: 1, converged: true },
      },
    ])
  })

  it('splits two 4-cliques joined by one edge into exactly two communities (modularity 0.4231), wherever the bridge is', () => {
    for (const bridge of [['A1', 'B1'], ['A4', 'B1'], ['A2', 'B3']] as [string, string][]) {
      const g = graphOf([...names('A', 4), ...names('B', 4)], [...clique('A', 4), ...clique('B', 4), bridge])
      const r = result(louvainAlgorithm.run(g))
      expect(r.groups).toEqual([names('A', 4), names('B', 4)])
      expect(r.modularity).toBeCloseTo(2 * (6 / 13 - 0.25), 12) // worked out by hand: 0.4231
    }
  })

  it('keeps cliques apart where label propagation can merge them: the same bridge graphs, side by side', () => {
    const bridged = (bridge: [string, string]) => graphOf([...names('A', 4), ...names('B', 4)], [...clique('A', 4), ...clique('B', 4), bridge])
    // label propagation merges the cliques when the bridge touches the first node of the second clique (its label wins the tie there) ...
    expect(result(labelPropagationAlgorithm.run(bridged(['A1', 'B1']))).communityCount).toBe(1)
    expect(result(labelPropagationAlgorithm.run(bridged(['A4', 'B1']))).communityCount).toBe(1)
    // ... but not every placement: with the bridge elsewhere it happens to get two
    expect(result(labelPropagationAlgorithm.run(bridged(['A2', 'B3']))).communityCount).toBe(2)
    // Louvain gets two every time
    for (const bridge of [['A1', 'B1'], ['A4', 'B1'], ['A2', 'B3']] as [string, string][]) {
      expect(result(louvainAlgorithm.run(bridged(bridge))).communityCount).toBe(2)
    }
  })

  it('does much better than label propagation on the karate club, close to the best modularity possible there (0.4198)', () => {
    const g = karateClub()
    expect(g.edges).toHaveLength(78)
    const r = result(louvainAlgorithm.run(g))
    expect(r.converged).toBe(true)
    expect(r.communityCount).toBeGreaterThanOrEqual(3)
    expect(r.communityCount).toBeLessThanOrEqual(5)
    expect(r.modularity).toBeGreaterThan(0.4)
    expect(r.modularity).toBeLessThan(0.4198 + 1e-9) // no partition of this graph can score higher
    expect(r.modularity).toBeCloseTo(matrixModularity(g, r.communities), 10)
    expect(r.modularity).toBeGreaterThan(result(labelPropagationAlgorithm.run(g)).modularity + 0.2)
    expect(r.levels).toBeGreaterThanOrEqual(2) // the aggregation phase really ran
    expect(Math.max(...r.moveSizes)).toBeGreaterThan(1) // and moved whole communities at once
  })

  it('raises modularity with every single move, checked against the matrix form after each one (including moves of whole communities)', () => {
    const rand = seededRandom(8001)
    const graphs: Graph[] = [karateClub()]
    for (let trial = 0; trial < 30; trial++) graphs.push(randomGraph(rand, 8 + rand(8), 8 + rand(25), trial % 2 === 0))
    for (let trial = 0; trial < 6; trial++) graphs.push(randomGraph(rand, 40, 90, false)) // big enough to need several levels
    let sawAggregatedMove = false
    for (const g of graphs) {
      const events = louvainAlgorithm.run(g)
      const r = result(events)
      const n = g.nodes.length
      const labels: Record<string, number> = {}
      for (const e of events.slice(0, n)) if (e.type === 'assign_community') labels[e.nodeId] = e.community
      let q = matrixModularity(g, labels)
      let offset = n
      for (const size of r.moveSizes) {
        const group = events.slice(offset, offset + size)
        offset += size
        if (size > 1) sawAggregatedMove = true
        const moves = group.flatMap((e) => (e.type === 'assign_community' ? [e] : []))
        expect(moves).toHaveLength(size)
        expect(new Set(moves.map((e) => e.previousCommunity)).size).toBe(1) // one community leaves ...
        expect(new Set(moves.map((e) => e.community)).size).toBe(1) // ... for one other
        for (const e of moves) {
          expect(labels[e.nodeId]).toBe(e.previousCommunity)
          labels[e.nodeId] = e.community
        }
        const after = matrixModularity(g, labels)
        expect(after).toBeGreaterThan(q + 1e-9)
        q = after
      }
      expect(r.moves).toBe(r.moveSizes.length)
      expect(r.modularity).toBeGreaterThanOrEqual(q - 1e-9) // renumbering changes names, never the grouping
    }
    expect(sawAggregatedMove).toBe(true)
  })

  it('renumbers communities 1..k with no two communities sharing a number part-way, and ends exactly on the reported communities', () => {
    const rand = seededRandom(8102)
    for (let trial = 0; trial < 30; trial++) {
      const g = randomGraph(rand, 14, 24, false)
      const events = louvainAlgorithm.run(g)
      const r = result(events)
      const n = g.nodes.length
      const moveEvents = r.moveSizes.reduce((a, b) => a + b, 0)
      const labels = new Map<string, number>()
      for (const e of events.slice(0, n + moveEvents)) if (e.type === 'assign_community') labels.set(e.nodeId, e.community)
      const raw = new Map(labels)
      for (const e of events.slice(n + moveEvents, events.length - 1)) {
        if (e.type !== 'assign_community') throw new Error('expected a renumbering')
        expect(e.previousCommunity).toBe(labels.get(e.nodeId))
        for (const [other, number] of labels) {
          if (other !== e.nodeId && number === e.community) expect(raw.get(other)).toBe(raw.get(e.nodeId))
        }
        labels.set(e.nodeId, e.community)
      }
      expect(Object.fromEntries(labels)).toEqual(r.communities)
      expect([...new Set(labels.values())].sort((a, b) => a - b)).toEqual(Array.from({ length: r.communityCount }, (_, i) => i + 1))
      expect(r.groups.flat().sort()).toEqual(g.nodes.map((nd) => nd.id).sort())
    }
  })

  it('reports the true modularity of what it found, never below where it started (every node alone)', () => {
    const rand = seededRandom(8203)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomGraph(rand, 12, 10 + rand(20), trial % 2 === 0)
      const r = result(louvainAlgorithm.run(g))
      expect(r.modularity).toBeCloseTo(matrixModularity(g, r.communities), 10)
      const alone: Record<string, number> = {}
      g.nodes.forEach((node, i) => {
        alone[node.id] = i + 1
      })
      expect(r.modularity).toBeGreaterThanOrEqual(matrixModularity(g, alone) - 1e-12)
    }
  })

  it('separates disconnected clusters (two 5-cliques: modularity 0.5), and a ring of cliques into its cliques', () => {
    const g = graphOf([...names('A', 5), ...names('B', 5)], [...clique('A', 5), ...clique('B', 5)])
    const r = result(louvainAlgorithm.run(g))
    expect(r.groups).toEqual([names('A', 5), names('B', 5)])
    expect(r.modularity).toBeCloseTo(0.5, 12)

    const prefixes = ['P', 'Q', 'R', 'S', 'T']
    const ringIds = prefixes.flatMap((p) => names(p, 4))
    const ringEdges = [...prefixes.flatMap((p) => clique(p, 4)), ...prefixes.map((p, i): [string, string] => [`${p}1`, `${prefixes[(i + 1) % 5]}3`])]
    const ring = result(louvainAlgorithm.run(graphOf(ringIds, ringEdges)))
    expect(ring.groups).toEqual(prefixes.map((p) => names(p, 4))) // five cliques linked in a ring stay five communities
  })

  it('lets parallel edges pull harder, and ignores direction and weights (self-loops are covered by the random multigraphs in the checks above)', () => {
    // A is tied to C twice and to B once. Counting each tie once, joining B or C would score the same and the smaller label (B) would win;
    // counting both ties to C, joining C scores higher, so A's first move goes to C's community.
    const doubled = louvainAlgorithm.run(graphOf(['A', 'B', 'C'], [['A', 'C'], ['A', 'C'], ['A', 'B']]))
    expect(doubled[3]).toEqual({ type: 'assign_community', nodeId: 'A', community: 3, previousCommunity: 1 })
    const single = louvainAlgorithm.run(graphOf(['A', 'B', 'C'], [['A', 'C'], ['A', 'B']]))
    expect(single[3]).toEqual({ type: 'assign_community', nodeId: 'A', community: 2, previousCommunity: 1 })

    const rand = seededRandom(8304)
    for (let trial = 0; trial < 15; trial++) {
      const undirected = randomGraph(rand, 12, 22, false)
      const first = louvainAlgorithm.run(undirected)
      expect(louvainAlgorithm.run(undirected)).toEqual(first) // deterministic
      const directedWeighted: Graph = { ...undirected, directed: true, weighted: true, edges: undirected.edges.map((e, i) => ({ ...e, weight: 3 + i })) }
      expect(louvainAlgorithm.run(directedWeighted)).toEqual(first)
    }
  })

  it('handles an empty graph, a graph with no edges, and isolated nodes (each stays alone)', () => {
    expect(louvainAlgorithm.run(graphOf([], []))).toEqual([
      { type: 'finish', result: { communities: {}, groups: [], communityCount: 0, modularity: 0, moves: 0, moveSizes: [], levels: 0, converged: true } },
    ])
    const alone = result(louvainAlgorithm.run(graphOf(['A', 'B', 'C'], [])))
    expect(alone).toMatchObject({ communities: { A: 1, B: 2, C: 3 }, communityCount: 3, modularity: 0, moves: 0, levels: 0, converged: true })
    const withIsolated = result(louvainAlgorithm.run(graphOf(['A', 'B', 'Z'], [['A', 'B']])))
    expect(withIsolated.communities.A).toBe(withIsolated.communities.B)
    expect(withIsolated.communities.Z).not.toBe(withIsolated.communities.A)
  })

  it('stays fast: a 2,000-node random graph and a 5,000-node ring both settle', () => {
    const rand = seededRandom(8405)
    const random = result(louvainAlgorithm.run(randomGraph(rand, 2000, 6000, false)))
    expect(random.converged).toBe(true)
    expect(random.modularity).toBeGreaterThan(0.3)
    const n = 5000
    const ring = graphOf(names('v', n), Array.from({ length: n }, (_, i): [string, string] => [`v${i + 1}`, `v${((i + 1) % n) + 1}`]))
    const r = result(louvainAlgorithm.run(ring))
    expect(r.converged).toBe(true)
    expect(r.modularity).toBeGreaterThan(0.9) // a long ring splits into many arcs
  })

  it('needs nothing from the graph: it runs on directed and undirected graphs alike', () => {
    expect(louvainAlgorithm.requirements).toEqual({})
    expect(louvainAlgorithm.category).toBe('community')
    expect(checkRequirements(louvainAlgorithm, graphOf(['A'], []))).toEqual([])
    expect(checkRequirements(louvainAlgorithm, graphOf(['A'], [], true))).toEqual([])
  })
})

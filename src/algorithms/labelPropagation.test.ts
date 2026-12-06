import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { labelPropagationAlgorithm } from './labelPropagation'

function graphOf(ids: string[], edges: [string, string][], directed = false): Graph {
  return {
    ...createGraph({ directed }),
    nodes: ids.map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target })),
  }
}

interface LabelResult {
  communities: Record<string, number>
  groups: string[][]
  communityCount: number
  modularity: number
  moves: number
  rounds: number
  converged: boolean
  reason?: string
}
function result(events: AlgorithmEvent[]): LabelResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as LabelResult
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return Math.floor(s / 65536) % n // the high bits: the low bits of this generator repeat in very short cycles
  }
}

/** Random multigraph on 10 nodes: parallel edges and self-loops happen by chance. */
function randomGraph(rand: (n: number) => number, directed: boolean): Graph {
  const ids = Array.from({ length: 10 }, (_, i) => `n${i}`)
  const edges: [string, string][] = Array.from({ length: 5 + rand(21) }, () => [ids[rand(10)], ids[rand(10)]])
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

const edgeAgreement = (g: Graph, labels: Map<string, number>) =>
  g.edges.filter((e) => e.source !== e.target && labels.get(e.source) === labels.get(e.target)).length

describe('Label propagation', () => {
  it('emits the exact documented events: every node alone, the labels spreading, then the renumbering', () => {
    const g = graphOf(['A', 'B', 'C'], [['A', 'B'], ['B', 'C']])
    expect(labelPropagationAlgorithm.run(g)).toEqual([
      // everyone starts in a community of their own
      { type: 'assign_community', nodeId: 'A', community: 1, previousCommunity: null },
      { type: 'assign_community', nodeId: 'B', community: 2, previousCommunity: null },
      { type: 'assign_community', nodeId: 'C', community: 3, previousCommunity: null },
      // pass 1: A sees only B, so it takes B's label; B sees 2 and 3 tied and keeps its own; C sees only B
      { type: 'assign_community', nodeId: 'A', community: 2, previousCommunity: 1 },
      { type: 'assign_community', nodeId: 'C', community: 2, previousCommunity: 3 },
      // pass 2 changes nothing, so the labels have settled; community 2 is renumbered to 1
      { type: 'assign_community', nodeId: 'A', community: 1, previousCommunity: 2 },
      { type: 'assign_community', nodeId: 'B', community: 1, previousCommunity: 2 },
      { type: 'assign_community', nodeId: 'C', community: 1, previousCommunity: 2 },
      {
        type: 'finish',
        result: { communities: { A: 1, B: 1, C: 1 }, groups: [['A', 'B', 'C']], communityCount: 1, modularity: 0, moves: 2, rounds: 2, converged: true },
      },
    ])
  })

  it('ends in a stable labeling: every node holds one of the most common labels among its neighbors', () => {
    const rand = seededRandom(7001)
    for (let trial = 0; trial < 60; trial++) {
      const g = randomGraph(rand, trial % 2 === 0)
      const r = result(labelPropagationAlgorithm.run(g))
      expect(r.converged).toBe(true)
      for (const node of g.nodes) {
        const votes = new Map<number, number>()
        for (const e of g.edges) {
          if (e.source === e.target) continue // a self-loop does not vote
          const other = e.source === node.id ? e.target : e.target === node.id ? e.source : null
          if (other !== null) votes.set(r.communities[other], (votes.get(r.communities[other]) ?? 0) + 1)
        }
        if (votes.size === 0) continue
        expect(votes.get(r.communities[node.id]) ?? 0).toBe(Math.max(...votes.values()))
      }
    }
  })

  it('moves only to improve: each move adopts a neighbor\'s label and strictly increases the edges whose ends agree; the renumbering never shares a number', () => {
    const rand = seededRandom(7102)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomGraph(rand, false)
      const events = labelPropagationAlgorithm.run(g)
      const r = result(events)
      const n = g.nodes.length
      const labels = new Map<string, number>()
      for (const e of events.slice(0, n)) if (e.type === 'assign_community') labels.set(e.nodeId, e.community)

      for (const e of events.slice(n, n + r.moves)) {
        if (e.type !== 'assign_community') throw new Error('expected a move')
        expect(e.previousCommunity).toBe(labels.get(e.nodeId))
        const neighborLabels = g.edges.flatMap((edge) =>
          edge.source === edge.target ? [] : edge.source === e.nodeId ? [labels.get(edge.target)] : edge.target === e.nodeId ? [labels.get(edge.source)] : [],
        )
        expect(neighborLabels).toContain(e.community) // it adopted a label one of its neighbors holds
        const before = edgeAgreement(g, labels)
        labels.set(e.nodeId, e.community)
        expect(edgeAgreement(g, labels)).toBeGreaterThan(before)
      }

      const rawLabel = new Map(labels) // the settled labels, before they are renumbered
      for (const e of events.slice(n + r.moves, events.length - 1)) {
        if (e.type !== 'assign_community') throw new Error('expected a renumbering')
        expect(e.previousCommunity).toBe(labels.get(e.nodeId))
        for (const [other, number] of labels) {
          if (other !== e.nodeId && number === e.community) expect(rawLabel.get(other)).toBe(rawLabel.get(e.nodeId)) // only the same community may already hold the new number
        }
        labels.set(e.nodeId, e.community)
      }
      expect(Object.fromEntries(labels)).toEqual(r.communities)
      expect([...new Set(labels.values())].sort((a, b) => a - b)).toEqual(Array.from({ length: r.communityCount }, (_, i) => i + 1))
    }
  })

  it('separates disconnected clusters: two 5-cliques become two communities with modularity 0.5', () => {
    const g = graphOf([...names('A', 5), ...names('B', 5)], [...clique('A', 5), ...clique('B', 5)])
    const r = result(labelPropagationAlgorithm.run(g))
    expect(r.groups).toEqual([names('A', 5), names('B', 5)])
    expect(r.communityCount).toBe(2)
    expect(r.modularity).toBeCloseTo(0.5, 12)
  })

  it('has a known weakness, recorded here: two 4-cliques joined by a single edge merge into ONE community (Louvain keeps them apart)', () => {
    const g = graphOf([...names('A', 4), ...names('B', 4)], [...clique('A', 4), ...clique('B', 4), ['A1', 'B1']])
    const r = result(labelPropagationAlgorithm.run(g))
    expect(r.communityCount).toBe(1) // the label that wins at the bridge floods across it
    expect(r.modularity).toBeCloseTo(0, 12)
  })

  it('finds some structure on the karate club, within the best modularity that is possible there', () => {
    const g = karateClub()
    expect(g.edges).toHaveLength(78)
    const degree = (id: string) => g.edges.filter((e) => e.source === id || e.target === id).length
    expect([degree('k1'), degree('k33'), degree('k34')]).toEqual([16, 12, 17]) // the standard degrees: the edge list is the real one
    const r = result(labelPropagationAlgorithm.run(g))
    expect(r.converged).toBe(true)
    expect(r.communityCount).toBeGreaterThan(1)
    expect(r.modularity).toBeGreaterThan(0.15) // it does find structure, though a modest partition (Louvain does much better)
    expect(r.modularity).toBeLessThan(0.4198 + 1e-9) // 0.4198 is the highest modularity any partition of this graph can have
    expect(r.modularity).toBeCloseTo(matrixModularity(g, r.communities), 10)
  })

  it('lets parallel edges vote repeatedly, ignores self-loops, and leaves nodes without neighbors alone', () => {
    // A is tied to C twice and to B once: by votes alone C's label (3) beats B's (2); counted once they would tie, and the smaller label would win
    const doubled = labelPropagationAlgorithm.run(graphOf(['A', 'B', 'C'], [['A', 'C'], ['A', 'C'], ['A', 'B']]))
    expect(doubled[3]).toEqual({ type: 'assign_community', nodeId: 'A', community: 3, previousCommunity: 1 })

    const loops = result(labelPropagationAlgorithm.run(graphOf(['A', 'B', 'Z'], [['A', 'A'], ['A', 'A'], ['A', 'B']])))
    expect(loops.communities.A).toBe(loops.communities.B) // the self-loops do not hold A back from joining B
    expect(loops.communities.Z).not.toBe(loops.communities.A) // Z has no neighbors: it stays in a community of its own
  })

  it('handles an empty graph and a graph with no edges (every node stays alone, modularity 0)', () => {
    expect(labelPropagationAlgorithm.run(graphOf([], []))).toEqual([
      { type: 'finish', result: { communities: {}, groups: [], communityCount: 0, modularity: 0, moves: 0, rounds: 0, converged: true } },
    ])
    const r = result(labelPropagationAlgorithm.run(graphOf(['A', 'B', 'C'], [])))
    expect(r.communities).toEqual({ A: 1, B: 2, C: 3 })
    expect(r.groups).toEqual([['A'], ['B'], ['C']])
    expect(r).toMatchObject({ communityCount: 3, modularity: 0, moves: 0, rounds: 1, converged: true })
  })

  it('is deterministic, and ignores direction and weights', () => {
    const rand = seededRandom(7203)
    for (let trial = 0; trial < 20; trial++) {
      const undirected = randomGraph(rand, false)
      const first = labelPropagationAlgorithm.run(undirected)
      expect(labelPropagationAlgorithm.run(undirected)).toEqual(first)
      const directedWeighted: Graph = { ...undirected, directed: true, weighted: true, edges: undirected.edges.map((e, i) => ({ ...e, weight: 5 + i })) }
      expect(labelPropagationAlgorithm.run(directedWeighted)).toEqual(first)
    }
  })

  it('reports the true modularity of the communities it found, checked against the matrix form', () => {
    const rand = seededRandom(7304)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomGraph(rand, trial % 2 === 0)
      const r = result(labelPropagationAlgorithm.run(g))
      expect(r.modularity).toBeCloseTo(matrixModularity(g, r.communities), 10)
    }
  })

  it('stays fast: a 5,000-node ring and a 3,000-node random graph both settle', () => {
    const n = 5000
    const ring = graphOf(names('v', n), Array.from({ length: n }, (_, i): [string, string] => [`v${i + 1}`, `v${((i + 1) % n) + 1}`]))
    expect(result(labelPropagationAlgorithm.run(ring)).converged).toBe(true)
    const rand = seededRandom(7405)
    const ids = names('r', 3000)
    const random = graphOf(ids, Array.from({ length: 9000 }, (): [string, string] => [ids[rand(3000)], ids[rand(3000)]]))
    const r = result(labelPropagationAlgorithm.run(random))
    expect(r.converged).toBe(true)
    expect(r.rounds).toBeLessThanOrEqual(100)
  })

  it('needs nothing from the graph: it runs on directed and undirected graphs alike', () => {
    expect(labelPropagationAlgorithm.requirements).toEqual({})
    expect(labelPropagationAlgorithm.category).toBe('community')
    expect(checkRequirements(labelPropagationAlgorithm, graphOf(['A'], []))).toEqual([])
    expect(checkRequirements(labelPropagationAlgorithm, graphOf(['A'], [], true))).toEqual([])
  })
})

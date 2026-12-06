import { describe, expect, it } from 'vitest'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { buildCommunityGraph, modularityOf } from './communityGraph'

function graphOf(ids: string[], edges: [string, string][], directed = false): Graph {
  return {
    ...createGraph({ directed }),
    nodes: ids.map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target })),
  }
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return Math.floor(s / 65536) % n // the high bits: the low bits of this generator repeat in very short cycles
  }
}

const clique = (prefix: string, size: number): [string, string][] => {
  const out: [string, string][] = []
  for (let i = 1; i <= size; i++) for (let j = i + 1; j <= size; j++) out.push([`${prefix}${i}`, `${prefix}${j}`])
  return out
}
const names = (prefix: string, size: number) => Array.from({ length: size }, (_, i) => `${prefix}${i + 1}`)

/** Two 4-cliques joined by one edge: 13 edges, and the two cliques are the obvious communities. */
const twoCliquesAndABridge = () => graphOf([...names('A', 4), ...names('B', 4)], [...clique('A', 4), ...clique('B', 4), ['A1', 'B1']])

/** Independent reference: the matrix form, Q = (1 / 2m) * sum over i, j of (A_ij - k_i k_j / 2m) when i and j share a community. */
function matrixModularity(g: Graph, labels: Record<string, number>): number {
  const ids = g.nodes.map((n) => n.id)
  const index = new Map(ids.map((id, i) => [id, i]))
  const n = ids.length
  const a: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (const e of g.edges) {
    const i = index.get(e.source) ?? 0
    const j = index.get(e.target) ?? 0
    if (i === j) a[i][i] += 2 // a self-loop touches its node at both ends
    else {
      a[i][j] += 1
      a[j][i] += 1
    }
  }
  const k = a.map((row) => row.reduce((sum, value) => sum + value, 0))
  const twoM = k.reduce((sum, value) => sum + value, 0)
  if (twoM === 0) return 0
  let q = 0
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (labels[ids[i]] === labels[ids[j]]) q += a[i][j] - (k[i] * k[j]) / twoM
    }
  }
  return q / twoM
}

describe('community graph view', () => {
  it('ignores direction, keeps parallel edges as repeated ties, counts a self-loop twice toward degree but never as a neighbor, and skips unknown endpoints', () => {
    const g = graphOf(['A', 'B', 'C'], [['A', 'B'], ['B', 'A'], ['B', 'C'], ['C', 'C'], ['A', 'ghost']], true)
    const view = buildCommunityGraph(g)
    expect(view.nodeIds).toEqual(['A', 'B', 'C'])
    expect(view.edgeCount).toBe(4) // the edge to an unknown node is skipped; the rest count once each
    expect(view.neighbors).toEqual([[1, 1], [0, 0, 2], [1]]) // A-B twice, B-C once; the loop at C is not a neighbor
    expect(view.degree).toEqual([2, 3, 3]) // C: one edge to B plus a self-loop counted twice
    expect(view.selfLoops).toEqual([0, 0, 1])
  })

  it('scores hand-worked groupings: two 4-cliques joined by an edge, one big community, and every node alone', () => {
    const view = buildCommunityGraph(twoCliquesAndABridge())
    const cliques = [1, 1, 1, 1, 2, 2, 2, 2]
    // m = 13; each clique holds 6 edges and degree 13, so Q = 2 * (6/13 - (13/26)^2) = 0.4231
    expect(modularityOf(view, cliques)).toBeCloseTo(2 * (6 / 13 - 0.25), 12)
    expect(modularityOf(view, cliques)).toBeCloseTo(0.423077, 5)
    expect(modularityOf(view, [7, 7, 7, 7, 7, 7, 7, 7])).toBeCloseTo(0, 12) // everything together is exactly 0
    // every node alone: each term is -(k_i / 2m)^2, and the degrees are 3 (six nodes) and 4 (the two bridge ends)
    expect(modularityOf(view, [1, 2, 3, 4, 5, 6, 7, 8])).toBeCloseTo(-(6 * 9 + 2 * 16) / 26 ** 2, 12)
    // two separate 5-cliques: m = 20, each holds 10 edges and degree 20, so Q = 2 * (10/20 - (20/40)^2) = 0.5
    const separate = buildCommunityGraph(graphOf([...names('A', 5), ...names('B', 5)], [...clique('A', 5), ...clique('B', 5)]))
    expect(modularityOf(separate, [1, 1, 1, 1, 1, 2, 2, 2, 2, 2])).toBeCloseTo(0.5, 12)
  })

  it('matches the matrix form of modularity on many random multigraphs and groupings (self-loops, parallel edges, any label numbers)', () => {
    const rand = seededRandom(6001)
    for (let trial = 0; trial < 80; trial++) {
      const ids = names('n', 7)
      const edges: [string, string][] = Array.from({ length: 3 + rand(15) }, () => [ids[rand(7)], ids[rand(7)]])
      const g = graphOf(ids, edges, trial % 2 === 0)
      const labels: Record<string, number> = {}
      ids.forEach((id) => {
        labels[id] = 10 * rand(4) + 3 // arbitrary, non-compact numbers naming up to 4 groups
      })
      const view = buildCommunityGraph(g)
      expect(modularityOf(view, ids.map((id) => labels[id]))).toBeCloseTo(matrixModularity(g, labels), 10)
    }
  })

  it('is 0 when there are no edges, and does not depend on which numbers name the communities', () => {
    expect(modularityOf(buildCommunityGraph(graphOf(['A', 'B'], [])), [1, 2])).toBe(0)
    expect(modularityOf(buildCommunityGraph(graphOf([], [])), [])).toBe(0)
    const view = buildCommunityGraph(twoCliquesAndABridge())
    expect(modularityOf(view, [1, 1, 1, 1, 2, 2, 2, 2])).toBeCloseTo(modularityOf(view, [40, 40, 40, 40, -3, -3, -3, -3]), 12)
  })
})

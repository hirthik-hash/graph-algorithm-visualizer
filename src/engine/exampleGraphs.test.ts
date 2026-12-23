import { describe, expect, it } from 'vitest'
import { ALGORITHM_REGISTRY } from '../algorithms/registry'
import type { Graph } from '../model/graph'
import { RECIPE_SUMMARY } from './algorithmGraphs'
import type { GraphRecipe } from './algorithmGraphs'
import { algorithmProblems, defaultOptions } from './compare'
import { EXAMPLES, buildExample, exampleFor } from './exampleGraphs'

const RECIPES = Object.keys(RECIPE_SUMMARY) as GraphRecipe[]
const graphOf = (recipe: GraphRecipe) => buildExample(recipe).graph
const ids = (g: Graph) => g.nodes.map((n) => n.id)

// ---- independent brute-force references ----

/** Neighbours reachable in one step, following direction in a directed graph. */
function steps(g: Graph, from: string): { to: string; weight: number }[] {
  return g.edges.flatMap((e) => {
    const weight = e.weight ?? 1
    if (e.source === from) return [{ to: e.target, weight }]
    if (!g.directed && e.target === from) return [{ to: e.source, weight }]
    return []
  })
}

/** Every simple path between two nodes, as its total weight and edge count. */
function paths(g: Graph, from: string, to: string, seen: string[] = [from]): { cost: number; edges: number }[] {
  if (from === to) return [{ cost: 0, edges: 0 }]
  return steps(g, from).flatMap((s) =>
    seen.includes(s.to)
      ? []
      : paths(g, s.to, to, [...seen, s.to]).map((p) => ({ cost: p.cost + s.weight, edges: p.edges + 1 })),
  )
}

const cheapest = (g: Graph, from: string, to: string) => Math.min(...paths(g, from, to).map((p) => p.cost))

function reaches(g: Graph, from: string, to: string): boolean {
  return paths(g, from, to).length > 0
}

function connected(g: Graph): boolean {
  const undirected = { ...g, directed: false }
  return ids(g).every((id) => reaches(undirected, ids(g)[0] ?? '', id))
}

/** The smallest capacity of any cut that keeps the first node and drops the last: equals the maximum flow. */
function minCut(g: Graph): number {
  const [source, ...rest] = ids(g)
  const sink = rest.pop() ?? ''
  let best = Infinity
  for (let mask = 0; mask < 1 << rest.length; mask++) {
    const side = new Set([source, ...rest.filter((_, i) => (mask >> i) & 1)])
    side.delete(sink)
    const capacity = g.edges.filter((e) => side.has(e.source) && !side.has(e.target)).reduce((sum, e) => sum + (e.weight ?? 0), 0)
    best = Math.min(best, capacity)
  }
  return best
}

/** The lightest set of n - 1 edges that connects everything. */
function spanningWeight(g: Graph): number {
  let best = Infinity
  const pick = (from: number, chosen: Graph['edges']) => {
    if (chosen.length === g.nodes.length - 1) {
      if (connected({ ...g, edges: chosen })) best = Math.min(best, chosen.reduce((sum, e) => sum + (e.weight ?? 0), 0))
      return
    }
    for (let i = from; i < g.edges.length; i++) pick(i + 1, [...chosen, ...g.edges.slice(i, i + 1)])
  }
  pick(0, [])
  return best
}

function maxMatching(g: Graph, edges = g.edges): number {
  const [first, ...rest] = edges
  if (first === undefined) return 0
  const free = rest.filter((e) => ![e.source, e.target].some((id) => id === first.source || id === first.target))
  return Math.max(maxMatching(g, rest), 1 + maxMatching(g, free))
}

function colorable(g: Graph, colors: number, assigned: Map<string, number> = new Map()): boolean {
  const next = ids(g).find((id) => !assigned.has(id))
  if (next === undefined) return true
  const neighbours = steps({ ...g, directed: false }, next).map((s) => assigned.get(s.to))
  for (let c = 0; c < colors; c++) {
    if (neighbours.includes(c)) continue
    if (colorable(g, colors, new Map([...assigned, [next, c]]))) return true
  }
  return false
}

function tours(g: Graph, at: string, left: string[], home: string): number[] {
  const step = (to: string) => steps(g, at).find((s) => s.to === to)?.weight ?? Infinity
  if (left.length === 0) return [step(home)]
  return left.flatMap((next) => tours(g, next, left.filter((id) => id !== next), home).map((cost) => step(next) + cost))
}

function nearestNeighbourTour(g: Graph): number {
  const home = ids(g)[0] ?? ''
  const seen = new Set([home])
  let at = home
  let total = 0
  while (seen.size < g.nodes.length) {
    const next = steps(g, at)
      .filter((s) => !seen.has(s.to))
      .sort((a, b) => a.weight - b.weight)[0]
    if (next === undefined) return Infinity
    total += next.weight
    at = next.to
    seen.add(at)
  }
  return total + (steps(g, at).find((s) => s.to === home)?.weight ?? Infinity)
}

/** Groups of mutually reachable nodes, as sorted strings such as "ABC". */
function strongComponents(g: Graph): string[] {
  const groups = ids(g).map((a) => ids(g).filter((b) => reaches(g, a, b) && reaches(g, b, a)).join(''))
  return [...new Set(groups)]
}

function bridges(g: Graph): string[] {
  return g.edges
    .filter((e) => !connected({ ...g, edges: g.edges.filter((x) => x.id !== e.id) }))
    .map((e) => `${e.source}${e.target}`)
}

function finishReasons(events: readonly { type: string }[]): string[] {
  return events.flatMap((event) => {
    if (event.type !== 'finish') return []
    const reason = (event as { result?: { reason?: unknown } }).result?.reason
    return typeof reason === 'string' ? [reason] : []
  })
}

describe('example graphs', () => {
  it('has one example for every recipe, and so one for every registered algorithm', () => {
    expect(Object.keys(EXAMPLES).sort()).toEqual([...RECIPES].sort())
    expect(ALGORITHM_REGISTRY.filter((a) => exampleFor(a.id) === undefined).map((a) => a.id)).toEqual([])
    expect(exampleFor('no-such-algorithm')).toBeUndefined()
  })

  it('meets the declared requirements of every algorithm that uses it', () => {
    const bad = ALGORITHM_REGISTRY.flatMap((a) => {
      const example = exampleFor(a.id)
      return example === undefined ? [] : algorithmProblems(example.graph, a).map((p) => `${a.id}: ${p}`)
    })
    expect(bad).toEqual([])
  })

  it('every algorithm runs on its example without throwing and finishes with an answer, not a reason', () => {
    const bad = ALGORITHM_REGISTRY.flatMap((a) => {
      const example = exampleFor(a.id)
      if (example === undefined) return []
      return finishReasons(a.run(example.graph, defaultOptions(example.graph))).map((r) => `${a.id}: ${r}`)
    })
    expect(bad).toEqual([])
  })

  it('keeps every node on the canvas and apart from the others, with one-sentence ASCII texts', () => {
    for (const recipe of RECIPES) {
      const { title, teaches, graph } = buildExample(recipe)
      for (const a of graph.nodes) {
        expect((a.x ?? -1) >= 40 && (a.x ?? 801) <= 760 && (a.y ?? -1) >= 40 && (a.y ?? 501) <= 460, `${recipe} ${a.id}`).toBe(true)
        for (const b of graph.nodes) {
          if (a !== b) expect(Math.hypot((a.x ?? 0) - (b.x ?? 0), (a.y ?? 0) - (b.y ?? 0)), `${recipe} ${a.id}${b.id}`).toBeGreaterThanOrEqual(60)
        }
      }
      expect(/^[\x20-\x7E]+$/.test(title + teaches) && teaches.endsWith('.')).toBe(true)
    }
  })

  it('weighted: the cheapest route from A to F costs 6 over three edges, and every two-edge route costs more', () => {
    const g = graphOf('weighted-connected')
    const all = paths(g, 'A', 'F')
    expect(cheapest(g, 'A', 'F')).toBe(6)
    expect(all.filter((p) => p.cost === 6).map((p) => p.edges)).toEqual([3])
    expect(Math.min(...all.filter((p) => p.edges === 2).map((p) => p.cost))).toBeGreaterThan(6)
  })

  it('negative: the textbook distances from A', () => {
    const g = graphOf('negative')
    expect(ids(g).map((id) => cheapest(g, 'A', id))).toEqual([0, 2, 4, 7, -2])
  })

  it('flow: the maximum flow is 23', () => {
    expect(minCut(graphOf('flow'))).toBe(23)
  })

  it('spanning: all weights differ and the minimum spanning tree weighs 22', () => {
    const g = graphOf('spanning')
    expect(new Set(g.edges.map((e) => e.weight)).size).toBe(g.edges.length)
    expect(spanningWeight(g)).toBe(22)
  })

  it('matching: all four can be matched, but first-free-partner only manages three', () => {
    const g = graphOf('matching')
    expect(maxMatching(g)).toBe(4)
    const used = new Set<string>()
    let greedy = 0
    for (const e of g.edges) {
      if (used.has(e.source) || used.has(e.target)) continue
      used.add(e.source).add(e.target)
      greedy++
    }
    expect(greedy).toBe(3)
  })

  it('euler: connected with every degree even; coloring: exactly three colors', () => {
    const g = graphOf('euler')
    expect(connected(g)).toBe(true)
    expect(ids(g).filter((id) => steps(g, id).length % 2 !== 0)).toEqual([])
    expect(colorable(graphOf('coloring'), 2)).toBe(false)
    expect(colorable(graphOf('coloring'), 3)).toBe(true)
  })

  it('tour: nearest-neighbour is longer than the best round trip', () => {
    const g = graphOf('tour')
    const [home, ...rest] = ids(g)
    const best = Math.min(...tours(g, home ?? '', rest, home ?? ''))
    expect(best).toBe(18)
    expect(nearestNeighbourTour(g)).toBeGreaterThan(best)
  })

  it('structure: acyclic courses, three loops, two bridges, a dead end and three triangles', () => {
    const dag = graphOf('dag')
    expect(strongComponents(dag)).toHaveLength(dag.nodes.length)
    expect(strongComponents(graphOf('components'))).toEqual(['ABC', 'DEF', 'GH'])
    expect(bridges(graphOf('bridged'))).toEqual(['CD', 'FG'])
    expect(graphOf('dangling').edges.filter((e) => e.source === 'F')).toEqual([])
    expect(bridges(graphOf('clusters'))).toEqual(['CF', 'FI'])
  })
})

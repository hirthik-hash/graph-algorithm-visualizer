import { describe, expect, it } from 'vitest'
import { ALGORITHM_REGISTRY } from '../algorithms/registry'
import { addEdge, addNode, createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { algorithmProblems, defaultOptions } from './compare'
import { RECIPE_BY_ALGORITHM, RECIPE_SUMMARY, clusterOf, generateGraphFor, graphSizeLimits, recipeFor } from './algorithmGraphs'
import type { GraphRecipe } from './algorithmGraphs'

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1)
const SIZES = [1, 6, 10, 12, 40]

// ---- independent reference helpers: they read the graph only, never the generator ----

function adjacency(g: Graph, ignoreDirection: boolean): Map<string, string[]> {
  const adj = new Map<string, string[]>(g.nodes.map((n) => [n.id, []]))
  for (const e of g.edges) {
    adj.get(e.source)?.push(e.target)
    if (!g.directed || ignoreDirection) adj.get(e.target)?.push(e.source)
  }
  return adj
}

function reachableFrom(g: Graph, startId: string, ignoreDirection = false): Set<string> {
  const adj = adjacency(g, ignoreDirection)
  const seen = new Set<string>([startId])
  const queue = [startId]
  while (queue.length > 0) {
    const u = queue.shift() as string
    for (const v of adj.get(u) ?? []) {
      if (!seen.has(v)) {
        seen.add(v)
        queue.push(v)
      }
    }
  }
  return seen
}

function weakComponents(g: Graph): number {
  const seen = new Set<string>()
  let count = 0
  for (const n of g.nodes) {
    if (seen.has(n.id)) continue
    count++
    for (const id of reachableFrom(g, n.id, true)) seen.add(id)
  }
  return count
}

function hasDirectedCycle(g: Graph): boolean {
  const indegree = new Map<string, number>(g.nodes.map((n) => [n.id, 0]))
  for (const e of g.edges) indegree.set(e.target, (indegree.get(e.target) ?? 0) + 1)
  const queue = g.nodes.filter((n) => indegree.get(n.id) === 0).map((n) => n.id)
  let removed = 0
  while (queue.length > 0) {
    const u = queue.shift() as string
    removed++
    for (const e of g.edges) {
      if (e.source !== u) continue
      const left = (indegree.get(e.target) ?? 0) - 1
      indegree.set(e.target, left)
      if (left === 0) queue.push(e.target)
    }
  }
  return removed < g.nodes.length
}

function isBipartite(g: Graph): boolean {
  const adj = adjacency(g, true)
  const color = new Map<string, number>()
  for (const n of g.nodes) {
    if (color.has(n.id)) continue
    color.set(n.id, 0)
    const queue = [n.id]
    while (queue.length > 0) {
      const u = queue.shift() as string
      for (const v of adj.get(u) ?? []) {
        if (!color.has(v)) {
          color.set(v, 1 - (color.get(u) as number))
          queue.push(v)
        } else if (color.get(v) === color.get(u)) return false
      }
    }
  }
  return true
}

/** Bellman-Ford from a virtual source that reaches every node at cost 0: a change on the n-th pass means a negative cycle. */
function hasNegativeCycle(g: Graph): boolean {
  const dist = new Map<string, number>(g.nodes.map((n) => [n.id, 0]))
  for (let pass = 0; pass < g.nodes.length; pass++) {
    let changed = false
    for (const e of g.edges) {
      const candidate = (dist.get(e.source) ?? 0) + (e.weight ?? 1)
      if (candidate < (dist.get(e.target) ?? 0)) {
        dist.set(e.target, candidate)
        changed = true
      }
    }
    if (!changed) return false
  }
  return true
}

/** Sizes of the strongly connected components, from mutual reachability. */
function sccSizes(g: Graph): number[] {
  const reach = new Map(g.nodes.map((n) => [n.id, reachableFrom(g, n.id)] as const))
  const sizes: number[] = []
  const done = new Set<string>()
  for (const n of g.nodes) {
    if (done.has(n.id)) continue
    const members = g.nodes.filter((m) => reach.get(n.id)?.has(m.id) === true && reach.get(m.id)?.has(n.id) === true)
    members.forEach((m) => done.add(m.id))
    sizes.push(members.length)
  }
  return sizes
}

function bridgeCount(g: Graph): number {
  const before = weakComponents(g)
  return g.edges.filter((e) => weakComponents({ ...g, edges: g.edges.filter((x) => x.id !== e.id) }) > before).length
}

function degrees(g: Graph): Map<string, number> {
  const d = new Map<string, number>(g.nodes.map((n) => [n.id, 0]))
  for (const e of g.edges) {
    d.set(e.source, (d.get(e.source) ?? 0) + 1)
    d.set(e.target, (d.get(e.target) ?? 0) + 1)
  }
  return d
}

/** Whatever the model itself rejects, plus self-loops, parallel edges and missing coordinates. */
function modelProblems(g: Graph): string[] {
  const problems: string[] = []
  try {
    let rebuilt = createGraph({ directed: g.directed, weighted: g.weighted })
    for (const n of g.nodes) rebuilt = addNode(rebuilt, n)
    for (const e of g.edges) rebuilt = addEdge(rebuilt, e)
  } catch (err) {
    problems.push(err instanceof Error ? err.message : String(err))
  }
  const seen = new Set<string>()
  for (const e of g.edges) {
    if (e.source === e.target) problems.push(`self-loop on ${e.source}`)
    const key = g.directed ? `${e.source}->${e.target}` : [e.source, e.target].sort().join('-')
    if (seen.has(key)) problems.push(`parallel edge ${key}`)
    seen.add(key)
  }
  if (g.nodes.some((n) => !Number.isFinite(n.x) || !Number.isFinite(n.y))) problems.push('a node has no coordinates')
  return problems
}

// ---- helpers for walking every graph of a recipe ----

function graphsFor(recipe: GraphRecipe): { label: string; graph: Graph }[] {
  const out: { label: string; graph: Graph }[] = []
  for (const algorithm of ALGORITHM_REGISTRY) {
    if (recipeFor(algorithm.id) !== recipe) continue
    for (const nodeCount of SIZES) {
      for (const seed of SEEDS) out.push({ label: `${algorithm.id} n=${nodeCount} seed=${seed}`, graph: generateGraphFor(algorithm, { nodeCount, seed }) })
    }
  }
  if (out.length === 0) throw new Error(`no registered algorithm uses the ${recipe} recipe`)
  return out
}

/** The labels of the recipe's graphs that fail the check. */
const failing = (recipe: GraphRecipe, ok: (g: Graph) => boolean) => graphsFor(recipe).filter((x) => !ok(x.graph)).map((x) => x.label)

function finishReasons(events: readonly { type: string }[]): string[] {
  const reasons: string[] = []
  for (const event of events) {
    if (event.type !== 'finish') continue
    const result = (event as { result?: unknown }).result
    if (typeof result === 'object' && result !== null && 'reason' in result) {
      const reason = (result as { reason: unknown }).reason
      if (typeof reason === 'string') reasons.push(reason)
    }
  }
  return reasons
}

describe('recipes', () => {
  it('has a recipe for every registered algorithm and for no other id', () => {
    const registered = new Set(ALGORITHM_REGISTRY.map((a) => a.id))
    expect(ALGORITHM_REGISTRY.filter((a) => recipeFor(a.id) === undefined).map((a) => a.id)).toEqual([])
    expect(Object.keys(RECIPE_BY_ALGORITHM).filter((id) => !registered.has(id))).toEqual([])
  })

  it('gives every recipe in use a one-line ASCII summary and size limits', () => {
    const used = new Set(Object.values(RECIPE_BY_ALGORITHM))
    expect(used.size).toBe(Object.keys(RECIPE_SUMMARY).length)
    for (const text of Object.values(RECIPE_SUMMARY)) {
      expect(/^[\x20-\x7E]+$/.test(text) && text.endsWith('.')).toBe(true)
    }
    for (const algorithm of ALGORITHM_REGISTRY) {
      const limits = graphSizeLimits(algorithm.id)
      expect(limits !== undefined && limits.min >= 2 && limits.max >= limits.min).toBe(true)
    }
  })
})

describe('generateGraphFor', () => {
  it('meets the algorithm declared requirements and the model rules, for every algorithm, size and seed', () => {
    const bad: string[] = []
    for (const algorithm of ALGORITHM_REGISTRY) {
      for (const nodeCount of SIZES) {
        for (const seed of SEEDS) {
          const graph = generateGraphFor(algorithm, { nodeCount, seed })
          const problems = [...algorithmProblems(graph, algorithm), ...modelProblems(graph)]
          if (problems.length > 0) bad.push(`${algorithm.id} n=${nodeCount} seed=${seed}: ${problems[0]}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('is deterministic, and different seeds give different graphs', () => {
    for (const algorithm of ALGORITHM_REGISTRY) {
      expect(generateGraphFor(algorithm, { nodeCount: 12, seed: 5 })).toEqual(generateGraphFor(algorithm, { nodeCount: 12, seed: 5 }))
      const distinct = new Set(SEEDS.map((seed) => JSON.stringify(generateGraphFor(algorithm, { nodeCount: 12, seed }))))
      expect(distinct.size, algorithm.id).toBeGreaterThanOrEqual(5)
    }
  })

  it('moves the node count into the recipe limits, and a non-number to 10', () => {
    expect(graphSizeLimits('held-karp')).toEqual({ min: 3, max: 8 })
    expect(graphSizeLimits('exact-coloring')).toEqual({ min: 3, max: 10 })
    const nodes = (id: string, nodeCount: number) => generateGraphFor({ id }, { nodeCount, seed: 1 }).nodes.length
    expect(nodes('held-karp', 100)).toBe(8)
    expect(nodes('held-karp', 1)).toBe(3)
    expect(nodes('exact-coloring', 50)).toBe(10)
    expect(nodes('tarjan-scc', 1)).toBe(4)
    expect(nodes('bfs', 7.9)).toBe(7)
    expect(nodes('bfs', Number.NaN)).toBe(10)
    for (const algorithm of ALGORITHM_REGISTRY) {
      const limits = graphSizeLimits(algorithm.id)
      expect(nodes(algorithm.id, 1000)).toBe(limits?.max)
      expect(nodes(algorithm.id, -5)).toBe(limits?.min)
    }
  })

  it('throws for an algorithm that has no recipe', () => {
    expect(() => generateGraphFor({ id: 'no-such-algorithm' }, { nodeCount: 8, seed: 1 })).toThrow('No graph recipe')
  })

  it('lets the first node, the default start, reach every node for algorithms that take a start or goal node', () => {
    const bad: string[] = []
    for (const algorithm of ALGORITHM_REGISTRY) {
      if (algorithm.requirements.startNode !== true && algorithm.requirements.goalNode !== true) continue
      for (const nodeCount of SIZES) {
        for (const seed of SEEDS) {
          const graph = generateGraphFor(algorithm, { nodeCount, seed })
          const first = defaultOptions(graph).startNodeId ?? ''
          if (reachableFrom(graph, first).size !== graph.nodes.length) bad.push(`${algorithm.id} n=${nodeCount} seed=${seed}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('negative: directed, with at least one negative edge and no negative cycle', () => {
    const ok = (g: Graph) => g.directed && g.weighted && g.edges.some((e) => (e.weight ?? 0) < 0) && !hasNegativeCycle(g)
    expect(failing('negative', ok)).toEqual([])
  })

  it('flow: directed, with whole positive capacities, a source that has an outgoing edge and a sink that has an incoming one', () => {
    const ok = (g: Graph) => {
      const last = g.nodes[g.nodes.length - 1]?.id
      return (
        g.directed &&
        g.weighted &&
        g.edges.every((e) => Number.isInteger(e.weight) && (e.weight ?? 0) >= 1) &&
        g.edges.some((e) => e.source === 'A') &&
        g.edges.some((e) => e.target === last)
      )
    }
    expect(failing('flow', ok)).toEqual([])
  })

  it('matching: bipartite and undirected, with at least one edge', () => {
    expect(failing('matching', (g) => isBipartite(g) && !g.directed && g.edges.length >= 1)).toEqual([])
  })

  it('euler: connected, with every degree even, so an Euler circuit exists', () => {
    const ok = (g: Graph) => weakComponents(g) === 1 && [...degrees(g).values()].every((d) => d % 2 === 0)
    expect(failing('euler', ok)).toEqual([])
  })

  it('dag: directed and acyclic', () => {
    expect(failing('dag', (g) => g.directed && !hasDirectedCycle(g))).toEqual([])
  })

  it('components: at least two strongly connected components, each of at least two nodes', () => {
    const ok = (g: Graph) => {
      const sizes = sccSizes(g)
      return g.directed && sizes.length >= 2 && Math.min(...sizes) >= 2
    }
    expect(failing('components', ok)).toEqual([])
  })

  it('bridged: connected, with at least one bridge', () => {
    expect(failing('bridged', (g) => weakComponents(g) === 1 && bridgeCount(g) >= 1)).toEqual([])
  })

  it('clusters: connected, with more edges inside the clusters than between them', () => {
    const ok = (g: Graph) => {
      const index = new Map(g.nodes.map((n, i) => [n.id, i] as const))
      const n = g.nodes.length
      const same = (e: { source: string; target: string }) => clusterOf(index.get(e.source) ?? 0, n) === clusterOf(index.get(e.target) ?? 0, n)
      const inside = g.edges.filter(same).length
      return weakComponents(g) === 1 && inside > g.edges.length - inside
    }
    expect(failing('clusters', ok)).toEqual([])
  })

  it('spanning: connected, undirected and weighted', () => {
    expect(failing('spanning', (g) => weakComponents(g) === 1 && !g.directed && g.weighted)).toEqual([])
  })

  it('dangling: directed, with a last node that has no outgoing edge and every other node reachable by an incoming edge', () => {
    const ok = (g: Graph) => {
      const last = g.nodes[g.nodes.length - 1]?.id
      const hasIncoming = (id: string) => g.edges.some((e) => e.target === id)
      return g.directed && !g.edges.some((e) => e.source === last) && g.nodes.slice(1).every((n) => hasIncoming(n.id))
    }
    expect(failing('dangling', ok)).toEqual([])
  })

  it('tour: complete, undirected and weighted, with at most 8 nodes', () => {
    const ok = (g: Graph) => !g.directed && g.weighted && g.nodes.length <= 8 && g.edges.length === (g.nodes.length * (g.nodes.length - 1)) / 2
    expect(failing('tour', ok)).toEqual([])
  })

  it('every algorithm runs on its graphs without throwing and finishes with an answer, not a reason', () => {
    const bad: string[] = []
    for (const algorithm of ALGORITHM_REGISTRY) {
      for (const seed of SEEDS.slice(0, 10)) {
        const graph = generateGraphFor(algorithm, { nodeCount: 12, seed })
        const reasons = finishReasons(algorithm.run(graph, defaultOptions(graph)))
        if (reasons.length > 0) bad.push(`${algorithm.id} seed=${seed}: ${reasons[0]}`)
      }
    }
    expect(bad).toEqual([])
  })
})

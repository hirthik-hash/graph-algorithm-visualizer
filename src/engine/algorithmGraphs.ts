/**
 * Graphs made for an algorithm (v2.1 Day 20): "generate a graph that suits the
 * chosen algorithm". Each algorithm id maps to a RECIPE, and each recipe builds a
 * graph that has what that algorithm needs to show something: a flow network
 * with a source that reaches the sink, a graph with an Euler circuit, a directed
 * graph with a few strongly connected components, and so on.
 *
 * Like model/generator.ts it is deterministic (same algorithm, size and seed give
 * the same graph) and its guarantees hold BY CONSTRUCTION, whatever the seed,
 * rather than being checked afterwards. It reuses generateGraph for the basic
 * shapes and builds the rest from the model's own functions, so every model rule
 * (no duplicate ids, a weight on every edge of a weighted graph) still holds.
 *
 * Every registered algorithm must have a recipe (algorithmGraphs.test.ts fails
 * otherwise), and each generated graph must meet the requirements the algorithm
 * declares. The default start node is the first node and the goal node is the
 * last, as in the playback bar.
 */
import { generateGraph, nodeIdForIndex } from '../model/generator'
import { SCHEMA_VERSION, addEdge, nextEdgeId } from '../model/graph'
import type { Graph, GraphEdge } from '../model/graph'
import { circleLayout } from '../model/layout'
import type { Algorithm } from './algorithm'
import { makeRandom } from './random'

export type GraphRecipe =
  | 'connected'
  | 'weighted-connected'
  | 'spanning'
  | 'negative'
  | 'flow'
  | 'matching'
  | 'euler'
  | 'coloring'
  | 'dangling'
  | 'clusters'
  | 'tour'
  | 'dag'
  | 'components'
  | 'bridged'

export const RECIPE_BY_ALGORITHM: Readonly<Record<string, GraphRecipe | undefined>> = {
  bfs: 'connected',
  dfs: 'connected',
  'count-reachable': 'connected',
  'bidirectional-search': 'connected',
  dijkstra: 'weighted-connected',
  astar: 'weighted-connected',
  'bellman-ford': 'negative',
  'floyd-warshall': 'negative',
  johnson: 'negative',
  'ford-fulkerson': 'flow',
  'edmonds-karp': 'flow',
  dinic: 'flow',
  'hopcroft-karp': 'matching',
  hierholzer: 'euler',
  'greedy-coloring': 'coloring',
  'exact-coloring': 'coloring',
  pagerank: 'dangling',
  'label-propagation': 'clusters',
  louvain: 'clusters',
  'held-karp': 'tour',
  prim: 'spanning',
  kruskal: 'spanning',
  boruvka: 'spanning',
  kahn: 'dag',
  'dfs-topo': 'dag',
  'tarjan-scc': 'components',
  'kosaraju-scc': 'components',
  'bridges-articulation': 'bridged',
}

/** One sentence on what each recipe builds, for the generator panel. */
export const RECIPE_SUMMARY: Readonly<Record<GraphRecipe, string>> = {
  connected: 'A connected graph, so a run from the first node reaches every node.',
  'weighted-connected': 'A connected weighted graph with positive weights.',
  spanning: 'A connected, undirected, weighted graph with weights from 1 to 20.',
  negative: 'A directed weighted graph with some negative edges but no negative cycle.',
  flow: 'A directed flow network from the first node (source) to the last node (sink), with weights as capacities.',
  matching: 'A bipartite graph with a left side and a right side.',
  euler: 'A connected graph in which every node has an even degree, so an Euler circuit exists.',
  coloring: 'A small dense graph, good for comparing colorings.',
  dangling: 'A directed graph whose last node has no outgoing edges, to show how PageRank handles dead ends.',
  clusters: 'Several tightly linked groups joined by a few edges, so communities are visible.',
  tour: 'A small complete weighted graph, so a round trip through every node exists.',
  dag: 'A directed acyclic graph in which every node after the first has an incoming edge.',
  components: 'A directed graph of several cycles joined one way, so each strongly connected component is a ring.',
  bridged: 'A connected graph with a ring and branches hanging off it, so it has bridges and articulation points.',
}

const DEFAULT_NODE_COUNT = 10

/** The node counts a recipe works for. A request outside them is moved to the nearest limit. */
const SIZE_LIMITS: Readonly<Record<GraphRecipe, { min: number; max: number }>> = {
  connected: { min: 2, max: 16 },
  'weighted-connected': { min: 2, max: 16 },
  spanning: { min: 2, max: 16 },
  negative: { min: 3, max: 12 },
  flow: { min: 3, max: 12 },
  matching: { min: 2, max: 14 },
  euler: { min: 3, max: 14 },
  coloring: { min: 3, max: 10 },
  dangling: { min: 3, max: 14 },
  clusters: { min: 6, max: 16 },
  tour: { min: 3, max: 8 },
  dag: { min: 2, max: 16 },
  components: { min: 4, max: 16 },
  bridged: { min: 4, max: 16 },
}

/** The recipe for an algorithm id, or undefined when it has none. */
export function recipeFor(algorithmId: string): GraphRecipe | undefined {
  return RECIPE_BY_ALGORITHM[algorithmId]
}

/** The node counts available for an algorithm's graphs, or undefined when it has no recipe. */
export function graphSizeLimits(algorithmId: string): { min: number; max: number } | undefined {
  const recipe = recipeFor(algorithmId)
  return recipe === undefined ? undefined : SIZE_LIMITS[recipe]
}

/** How many clusters the "clusters" recipe makes for n nodes, and which cluster a node index is in. */
export function clusterCount(n: number): number {
  return Math.max(2, Math.min(4, Math.floor(n / 4)))
}
export function clusterOf(index: number, n: number): number {
  return Math.floor((index * clusterCount(n)) / n)
}

type Random = () => number
const randomInt = (random: Random, n: number) => Math.floor(random() * n)

/** An unweighted graph on n nodes laid out on a circle, with the given edges (node index pairs). */
function assemble(n: number, directed: boolean, pairs: readonly (readonly [number, number])[]): Graph {
  const nodes = circleLayout(n).map((p, i) => ({ id: nodeIdForIndex(i), x: p.x, y: p.y }))
  const edges: GraphEdge[] = pairs.map(([i, j], k) => ({ id: `e${k + 1}`, source: nodeIdForIndex(i), target: nodeIdForIndex(j) }))
  return { schemaVersion: SCHEMA_VERSION, directed, weighted: false, nodes, edges }
}

/** Gives every node after the first an incoming edge from an earlier node, so the first node reaches them all. */
function withIncomingEdges(graph: Graph, random: Random): Graph {
  let result = graph
  for (let j = 1; j < graph.nodes.length; j++) {
    const id = nodeIdForIndex(j)
    if (result.edges.some((e) => e.target === id)) continue
    result = addEdge(result, {
      id: nextEdgeId(result),
      source: nodeIdForIndex(randomInt(random, j)),
      target: id,
      ...(result.weighted ? { weight: 1 + randomInt(random, 9) } : {}),
    })
  }
  return result
}

/** A ring through every node, plus a few triangles that share no edge with anything: every degree stays even. */
function eulerGraph(n: number, random: Random): Graph {
  const pairs: [number, number][] = []
  const used = new Set<string>()
  const key = (i: number, j: number) => (i < j ? `${i},${j}` : `${j},${i}`)
  const add = (i: number, j: number) => {
    pairs.push([i, j])
    used.add(key(i, j))
  }
  for (let i = 0; i < n; i++) add(i, (i + 1) % n)
  for (let t = 0; t < Math.floor(n / 3); t++) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const a = randomInt(random, n)
      const b = randomInt(random, n)
      const c = randomInt(random, n)
      if (a === b || b === c || a === c) continue
      if (used.has(key(a, b)) || used.has(key(b, c)) || used.has(key(c, a))) continue
      add(a, b)
      add(b, c)
      add(c, a)
      break
    }
  }
  return assemble(n, false, pairs)
}

/** Groups of nodes: each group is connected inside, and neighbouring groups are joined by one or two edges. */
function clustersGraph(n: number, random: Random): Graph {
  const indices = Array.from({ length: n }, (_, i) => i)
  const groups = Array.from({ length: clusterCount(n) }, (_, k) => indices.filter((i) => clusterOf(i, n) === k))
  const pairs: [number, number][] = []
  for (const group of groups) {
    group.forEach((i, a) => {
      group.slice(a + 1).forEach((j, offset) => {
        if (offset === 0 || random() < 0.6) pairs.push([i, j])
      })
    })
  }
  groups.forEach((group, k) => {
    const next = groups.at(k + 1)
    const tail = group.at(-1)
    const head = next?.at(0)
    if (next === undefined || tail === undefined || head === undefined) return
    pairs.push([tail, head])
    if (random() < 0.5) {
      const a = group.at(randomInt(random, group.length))
      const b = next.at(randomInt(random, next.length))
      if (a !== undefined && b !== undefined && !pairs.some(([x, y]) => x === a && y === b)) pairs.push([a, b])
    }
  })
  return assemble(n, false, pairs)
}

/** Directed rings (one per group) joined only forwards, so the strongly connected components are exactly the rings. */
function componentsGraph(n: number, random: Random): Graph {
  const groupCount = Math.max(2, Math.min(4, Math.floor(n / 3)))
  const indices = Array.from({ length: n }, (_, i) => i)
  const groups = Array.from({ length: groupCount }, (_, k) => indices.filter((i) => Math.floor((i * groupCount) / n) === k))
  const pairs: [number, number][] = []
  for (const group of groups) {
    group.forEach((i, a) => {
      const next = group.at((a + 1) % group.length)
      if (next !== undefined) pairs.push([i, next])
    })
  }
  const pick = (group: readonly number[] | undefined) => group?.at(randomInt(random, group.length))
  groups.forEach((group, k) => {
    const from = pick(group)
    const to = pick(groups.at(k + 1))
    if (from !== undefined && to !== undefined) pairs.push([from, to])
    if (random() < 0.3) {
      const skipFrom = pick(group)
      const skipTo = pick(groups.at(k + 2))
      if (skipFrom !== undefined && skipTo !== undefined) pairs.push([skipFrom, skipTo])
    }
  })
  return assemble(n, true, pairs)
}

/** A ring of about half the nodes, with every other node hung off an earlier one: each hanging edge is a bridge. */
function bridgedGraph(n: number, random: Random): Graph {
  const ring = Math.max(3, Math.ceil(n / 2))
  const pairs: [number, number][] = []
  for (let i = 0; i < ring; i++) pairs.push([i, (i + 1) % ring])
  for (let j = ring; j < n; j++) pairs.push([randomInt(random, j), j])
  return assemble(n, false, pairs)
}

/**
 * A directed weighted graph with some negative edges and NO negative cycle. A forward tree plus a few back edges
 * gives cycles; then every weight w(u,v) becomes w + h(u) - h(v) for node potentials h. Around any cycle the
 * potentials cancel, so every cycle keeps its original, positive total, whatever the potentials are.
 */
function negativeGraph(n: number, seed: number, random: Random): Graph {
  let graph = generateGraph({ shape: 'sparse', nodeCount: n, seed, directed: true, weighted: true })
  for (let tries = 0, added = 0; added < Math.ceil(n / 4) && tries < 10 * n; tries++) {
    const a = randomInt(random, n)
    const b = randomInt(random, n)
    if (a === b) continue
    const source = nodeIdForIndex(Math.max(a, b))
    const target = nodeIdForIndex(Math.min(a, b))
    if (graph.edges.some((e) => e.source === source && e.target === target)) continue
    graph = addEdge(graph, { id: nextEdgeId(graph), source, target, weight: 1 + randomInt(random, 9) })
    added++
  }
  const potential = graph.nodes.map(() => randomInt(random, 7))
  const indexOf = new Map(graph.nodes.map((node, i) => [node.id, i] as const))
  const first = graph.edges.at(0)
  if (first !== undefined) {
    // Make the first edge negative for certain: its target's potential exceeds its weight plus its source's.
    const u = indexOf.get(first.source) ?? 0
    const v = indexOf.get(first.target) ?? 0
    potential[u] = 0
    potential[v] = (first.weight ?? 1) + 2
  }
  const h = (id: string) => potential[indexOf.get(id) ?? 0] ?? 0
  const edges = graph.edges.map((e) => ({ ...e, weight: (e.weight ?? 1) + h(e.source) - h(e.target) }))
  return { ...graph, edges }
}

/**
 * A graph for the algorithm. nodeCount is moved into the recipe's limits (a
 * non-numeric count becomes 10); the same algorithm, size and seed always give
 * the same graph. Throws for an algorithm that has no recipe.
 */
export function generateGraphFor(algorithm: Pick<Algorithm, 'id'>, options: { nodeCount: number; seed: number }): Graph {
  const recipe = recipeFor(algorithm.id)
  if (recipe === undefined) throw new Error(`No graph recipe for algorithm "${algorithm.id}"`)
  const { min, max } = SIZE_LIMITS[recipe]
  const requested = Number.isFinite(options.nodeCount) ? Math.floor(options.nodeCount) : DEFAULT_NODE_COUNT
  const n = Math.max(min, Math.min(max, requested))
  const seed = options.seed
  const random = makeRandom(seed + 104729) // a stream of its own, apart from generateGraph's

  switch (recipe) {
    case 'connected':
      return generateGraph({ shape: 'sparse', nodeCount: n, seed })
    case 'weighted-connected':
      return generateGraph({ shape: 'sparse', nodeCount: n, seed, weighted: true })
    case 'spanning':
      return generateGraph({ shape: 'sparse', nodeCount: n, seed, weighted: true, maxWeight: 20 })
    case 'negative':
      return negativeGraph(n, seed, random)
    case 'flow':
      return withIncomingEdges(generateGraph({ shape: 'dag', nodeCount: n, seed, weighted: true }), random)
    case 'matching': {
      const graph = generateGraph({ shape: 'bipartite', nodeCount: n, seed })
      return graph.edges.length > 0 ? graph : assemble(n, false, [[0, Math.ceil(n / 2)]])
    }
    case 'euler':
      return eulerGraph(n, random)
    case 'coloring':
      return generateGraph({ shape: 'dense', nodeCount: n, seed })
    case 'dangling': {
      const base = generateGraph({ shape: 'random', nodeCount: n, seed, directed: true })
      const lastId = nodeIdForIndex(n - 1)
      return withIncomingEdges({ ...base, edges: base.edges.filter((e) => e.source !== lastId) }, random)
    }
    case 'clusters':
      return clustersGraph(n, random)
    case 'tour':
      return generateGraph({ shape: 'complete', nodeCount: n, seed, weighted: true })
    case 'dag':
      return withIncomingEdges(generateGraph({ shape: 'dag', nodeCount: n, seed }), random)
    case 'components':
      return componentsGraph(n, random)
    case 'bridged':
      return bridgedGraph(n, random)
  }
}

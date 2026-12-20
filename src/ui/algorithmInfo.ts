/**
 * Algorithm info (v2.1 Day 19), for the searchable picker.
 *
 * What each algorithm NEEDS is never written by hand: describeNeeds() builds it
 * from the requirements the algorithm itself declares, so the text cannot say
 * something the picker does not enforce. Hand-written text is limited to a
 * one-sentence summary and an optional short note for things a requirement
 * cannot express (small graphs only, what the weight means). Complexity comes
 * from BIG_O (compare.ts) and the family from CATEGORY_LABEL (pickerLabels.ts).
 * algorithmInfo.test.ts checks every registered algorithm has exactly one entry.
 */
import type { Algorithm } from '../engine/algorithm'
import { BIG_O } from '../engine/compare'
import { CATEGORY_LABEL, endpointLabels } from './pickerLabels'

export interface AlgorithmInfo {
  /** One sentence on what the algorithm does. It never states what graph is needed. */
  summary: string
  /** Optional, one short sentence for what the declared requirements cannot say. */
  note?: string
}

export const ALGORITHM_INFO: Record<string, AlgorithmInfo> = {
  bfs: {
    summary: 'Explores level by level from the start node, finding the fewest-edge path to every reachable node.',
  },
  dfs: {
    summary: 'Dives as deep as possible along each branch before backing up, recording the order of discovery.',
  },
  dijkstra: {
    summary: 'Finds the cheapest path from the start to every node by always settling the closest unsettled node.',
  },
  'bellman-ford': {
    summary: 'Relaxes every edge repeatedly to find the cheapest path from the start to every node.',
    note: 'Negative weights are allowed.',
  },
  astar: {
    summary: 'Dijkstra guided by a distance estimate based on node positions, so it explores fewer nodes.',
  },
  'bidirectional-search': {
    summary: 'Searches from the start and from the goal at once and stops when the two searches meet.',
    note: 'Edge weights are ignored: it finds the fewest-edge path.',
  },
  'floyd-warshall': {
    summary: 'Computes cheapest paths between every pair of nodes by trying each node as a waypoint.',
    note: 'Negative weights are allowed.',
  },
  johnson: {
    summary: 'All-pairs cheapest paths: reweights edges with Bellman-Ford, then runs Dijkstra from every node.',
    note: 'Negative weights are allowed.',
  },
  'ford-fulkerson': {
    summary: 'Maximum flow by repeatedly finding any path with spare capacity and pushing flow along it.',
    note: 'Edge weight is used as capacity.',
  },
  'edmonds-karp': {
    summary: 'Ford-Fulkerson that always augments along a shortest path, which bounds the amount of work.',
    note: 'Edge weight is used as capacity.',
  },
  dinic: {
    summary: 'Maximum flow in phases: build a level graph with BFS, then push a blocking flow with DFS.',
    note: 'Edge weight is used as capacity.',
  },
  'hopcroft-karp': {
    summary: 'Maximum bipartite matching by augmenting along many shortest paths in each phase.',
    note: 'The bipartite check ignores edge direction.',
  },
  hierholzer: {
    summary: 'Finds a path or circuit that uses every edge exactly once, by splicing closed trails together.',
    note: 'Only a graph that has an Euler trail or circuit has an answer.',
  },
  'greedy-coloring': {
    summary: 'Colors nodes one at a time with the smallest color no neighbor uses: fast, but not always optimal.',
  },
  'exact-coloring': {
    summary: 'Finds the fewest colors that work by systematic search, which grows exponentially with graph size.',
    note: 'Small graphs only: the search is step-limited.',
  },
  pagerank: {
    summary: 'Ranks nodes by repeatedly passing importance along edges until the scores settle.',
  },
  'label-propagation': {
    summary: 'Community detection: every node repeatedly adopts the most common label among its neighbors.',
  },
  louvain: {
    summary: 'Community detection that moves nodes to raise modularity, then merges communities and repeats.',
  },
  'held-karp': {
    summary: 'Exact shortest round trip through every node, by dynamic programming over subsets of nodes.',
    note: 'Small graphs only: a size warning appears above 16 nodes.',
  },
  prim: {
    summary: 'Grows a minimum spanning tree from the start node by repeatedly adding the cheapest edge leaving the tree.',
  },
  kruskal: {
    summary: 'Builds a minimum spanning tree by taking edges from cheapest to dearest unless they close a cycle.',
  },
  boruvka: {
    summary: 'Builds a minimum spanning tree in rounds, each component adding its cheapest outgoing edge.',
  },
  kahn: {
    summary: 'Topological order by repeatedly removing nodes that have no remaining incoming edges.',
    note: 'A graph with a cycle has no complete order.',
  },
  'dfs-topo': {
    summary: 'Topological order from depth-first finishing times, read in reverse.',
    note: 'A graph with a cycle has no complete order.',
  },
  'count-reachable': {
    summary: 'Counts how many nodes can be reached from the start node.',
  },
  'tarjan-scc': {
    summary: 'Finds strongly connected components in one depth-first pass using discovery times and low-links.',
  },
  'kosaraju-scc': {
    summary: 'Finds strongly connected components with two depth-first passes: one on the graph, one on its reverse.',
  },
  'bridges-articulation': {
    summary: 'Finds the edges and nodes whose removal disconnects the graph, using depth-first low-links.',
  },
}

/**
 * What graph the algorithm needs, as one sentence built only from its declared
 * requirements. Flow algorithms read their two nodes as a source and a sink.
 * "Any graph" means the picker enforces nothing for this algorithm.
 */
export function describeNeeds(algorithm: Pick<Algorithm, 'category' | 'requirements'>): string {
  const r = algorithm.requirements
  const traits: string[] = []
  if (r.graphType !== undefined) traits.push(r.graphType)
  if (r.weighted === true) traits.push('weighted')
  if (r.bipartite === true) traits.push('bipartite')

  const first = traits[0]
  let graph =
    first === undefined ? 'Any graph' : `${/^[aeiou]/.test(first) ? 'An' : 'A'} ${traits.join(', ')} graph`
  if (r.nonNegativeWeights === true) graph += ' with non-negative weights'

  const labels = endpointLabels(algorithm)
  const nodes: string[] = []
  if (r.startNode === true) nodes.push(`a ${labels.start.toLowerCase()} node`)
  if (r.goalNode === true) nodes.push(`a ${labels.goal.toLowerCase()} node`)

  return (nodes.length === 0 ? graph : `${graph}; ${nodes.join(' and ')}`) + '.'
}

/** Shown where a BIG_O row is missing. Plain ASCII; compare.ts uses its own dash for the same gap. */
export const NOT_LISTED = 'not listed'

/** The time and space complexity for an algorithm id, or null when BIG_O has no row for it. */
export function complexityOf(id: string): { time: string; space: string } | null {
  return BIG_O[id] ?? null
}

/** Everything the picker shows about one algorithm. */
export interface AlgorithmView {
  id: string
  name: string
  /** The group label, for example "Network Flow". */
  family: string
  summary: string
  needs: string
  note: string | null
  time: string
  space: string
}

export function describeAlgorithm(algorithm: Algorithm): AlgorithmView {
  const info = ALGORITHM_INFO[algorithm.id]
  const complexity = complexityOf(algorithm.id)
  return {
    id: algorithm.id,
    name: algorithm.name,
    family: CATEGORY_LABEL[algorithm.category],
    summary: info?.summary ?? '',
    needs: describeNeeds(algorithm),
    note: info?.note ?? null,
    time: complexity?.time ?? NOT_LISTED,
    space: complexity?.space ?? NOT_LISTED,
  }
}

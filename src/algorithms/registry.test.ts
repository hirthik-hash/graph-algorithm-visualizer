import { describe, expect, it } from 'vitest'
import { ALGORITHM_REGISTRY, getAlgorithmById } from './registry'

describe('algorithm registry', () => {
  it('lists every algorithm built so far, each with a unique id', () => {
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(13) // 10 original + the Day 15 proof + Tarjan's SCC + bridges/articulation (Milestone 6)
    const ids = ALGORITHM_REGISTRY.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('getAlgorithmById finds a real algorithm and returns undefined for an unknown id', () => {
    expect(getAlgorithmById('bfs')?.name).toBe('Breadth-First Search')
    expect(getAlgorithmById('nope')).toBeUndefined()
  })

  it('every algorithm has the shape checkRequirements and run() expect', () => {
    for (const a of ALGORITHM_REGISTRY) {
      expect(typeof a.id).toBe('string')
      expect(typeof a.name).toBe('string')
      expect(typeof a.run).toBe('function')
      expect(typeof a.requirements).toBe('object')
    }
  })

  it('includes the Milestone 6 connectivity algorithms, so the registry-wide stress and comparison tests cover them', () => {
    expect(getAlgorithmById('tarjan-scc')?.category).toBe('connectivity')
    expect(getAlgorithmById('bridges-articulation')?.category).toBe('connectivity')
  })

  it("includes Kosaraju's SCC (v2 Day 1), so the registry-wide tests cover it alongside Tarjan's", () => {
    expect(getAlgorithmById('kosaraju-scc')?.category).toBe('connectivity')
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(14)
  })

  it('includes Bidirectional Search (v2 Day 2) as a shortest-path algorithm that needs a start and a goal node', () => {
    const algorithm = getAlgorithmById('bidirectional-search')
    expect(algorithm?.category).toBe('shortest-path')
    expect(algorithm?.requirements).toEqual({ startNode: true, goalNode: true })
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(15)
  })

  it("includes Boruvka's MST (v2 Day 3) as an undirected spanning-tree algorithm, alongside Prim's and Kruskal's", () => {
    const algorithm = getAlgorithmById('boruvka')
    expect(algorithm?.category).toBe('spanning-tree')
    expect(algorithm?.requirements).toEqual({ graphType: 'undirected' })
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(16)
  })

  it("includes Johnson's all-pairs algorithm (v2 Day 4) next to Floyd-Warshall, for weighted graphs", () => {
    const algorithm = getAlgorithmById('johnson')
    expect(algorithm?.category).toBe('all-pairs')
    expect(algorithm?.requirements).toEqual({ weighted: true })
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(17)
  })

  it('includes Ford-Fulkerson and Edmonds-Karp (v2 Day 6) in the flow category, needing a source and a sink', () => {
    for (const id of ['ford-fulkerson', 'edmonds-karp']) {
      const algorithm = getAlgorithmById(id)
      expect(algorithm?.category).toBe('flow')
      expect(algorithm?.requirements).toEqual({
        graphType: 'directed',
        weighted: true,
        nonNegativeWeights: true,
        startNode: true,
        goalNode: true,
      })
    }
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(19)
  })

  it("includes Dinic's algorithm (v2 Day 8) in the flow category, with the same requirements as the other max-flow algorithms", () => {
    const algorithm = getAlgorithmById('dinic')
    expect(algorithm?.category).toBe('flow')
    expect(algorithm?.requirements).toEqual(getAlgorithmById('edmonds-karp')?.requirements)
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(20)
  })

  it('includes Hopcroft-Karp (v2 Day 9) in its own matching category, for bipartite graphs only', () => {
    const algorithm = getAlgorithmById('hopcroft-karp')
    expect(algorithm?.category).toBe('matching')
    expect(algorithm?.requirements).toEqual({ bipartite: true })
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(21)
  })

  it("includes Hierholzer's Euler trail (v2 Day 10) in its own Eulerian category, with no requirements on the graph", () => {
    const algorithm = getAlgorithmById('hierholzer')
    expect(algorithm?.category).toBe('eulerian')
    expect(algorithm?.requirements).toEqual({})
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(22)
  })

  it('includes greedy and exact graph coloring (v2 Day 11) in the coloring category, with no requirements on the graph', () => {
    for (const id of ['greedy-coloring', 'exact-coloring']) {
      const algorithm = getAlgorithmById(id)
      expect(algorithm?.category).toBe('coloring')
      expect(algorithm?.requirements).toEqual({})
    }
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(24)
  })

  it('includes PageRank (v2 Day 12) in its own ranking category, with no requirements on the graph', () => {
    const algorithm = getAlgorithmById('pagerank')
    expect(algorithm?.category).toBe('ranking')
    expect(algorithm?.requirements).toEqual({})
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(25)
  })

  it('includes Label Propagation (v2 Day 13) in its own community category, with no requirements on the graph', () => {
    const algorithm = getAlgorithmById('label-propagation')
    expect(algorithm?.category).toBe('community')
    expect(algorithm?.requirements).toEqual({})
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(26)
  })

  it('includes Louvain (v2 Day 14) next to Label Propagation in the community category, with no requirements on the graph', () => {
    const algorithm = getAlgorithmById('louvain')
    expect(algorithm?.category).toBe('community')
    expect(algorithm?.requirements).toEqual({})
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(27)
  })

  it('includes Held-Karp (v2 Day 15) in its own tour category, with no requirements on the graph', () => {
    const algorithm = getAlgorithmById('held-karp')
    expect(algorithm?.category).toBe('tour')
    expect(algorithm?.requirements).toEqual({})
    expect(ALGORITHM_REGISTRY.length).toBeGreaterThanOrEqual(28)
  })
})

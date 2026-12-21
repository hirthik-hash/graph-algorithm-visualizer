import { describe, expect, it } from 'vitest'
import { ALGORITHM_REGISTRY, getAlgorithmById } from '../algorithms/registry'
import type { Algorithm } from '../engine/algorithm'
import { BIG_O } from '../engine/compare'
import { ALGORITHM_INFO, NOT_LISTED, complexityOf, describeAlgorithm, describeNeeds } from './algorithmInfo'

function registered(id: string): Algorithm {
  const a = getAlgorithmById(id)
  if (a === undefined) throw new Error(`no algorithm with id ${id}`)
  return a
}

describe('describeNeeds', () => {
  it('says any graph when nothing is declared', () => {
    expect(describeNeeds({ category: 'traversal', requirements: {} })).toBe('Any graph.')
  })

  it('writes the traits in a fixed order, then the nodes', () => {
    const text = describeNeeds({
      category: 'shortest-path',
      requirements: { graphType: 'directed', weighted: true, nonNegativeWeights: true, startNode: true, goalNode: true },
    })
    expect(text).toBe('A directed, weighted graph with non-negative weights; a start node and a goal node.')
  })

  it('uses a or an to suit the first word', () => {
    expect(describeNeeds({ category: 'ordering', requirements: { graphType: 'undirected' } })).toBe('An undirected graph.')
    expect(
      describeNeeds({ category: 'spanning-tree', requirements: { graphType: 'undirected', weighted: true } }),
    ).toBe('An undirected, weighted graph.')
    expect(describeNeeds({ category: 'ordering', requirements: { graphType: 'directed' } })).toBe('A directed graph.')
    expect(describeNeeds({ category: 'all-pairs', requirements: { weighted: true } })).toBe('A weighted graph.')
  })

  it('calls the two nodes a source and a sink for the flow category only', () => {
    const requirements = { graphType: 'directed', startNode: true, goalNode: true } as const
    expect(describeNeeds({ category: 'flow', requirements })).toBe('A directed graph; a source node and a sink node.')
    expect(describeNeeds({ category: 'traversal', requirements })).toBe('A directed graph; a start node and a goal node.')
  })

  it('names only what is declared', () => {
    expect(describeNeeds({ category: 'traversal', requirements: { startNode: true } })).toBe('Any graph; a start node.')
    expect(describeNeeds({ category: 'matching', requirements: { bipartite: true } })).toBe('A bipartite graph.')
  })

  it('reads back to exactly the declared requirements for every registered algorithm', () => {
    const mismatches: string[] = []
    for (const a of ALGORITHM_REGISTRY) {
      const r = a.requirements
      const text = describeNeeds(a)
      const declared = {
        graphType: r.graphType ?? null,
        weighted: r.weighted === true,
        nonNegative: r.nonNegativeWeights === true,
        bipartite: r.bipartite === true,
        start: r.startNode === true,
        goal: r.goalNode === true,
      }
      const parsed = {
        graphType: /\bundirected\b/.test(text) ? 'undirected' : /\bdirected\b/.test(text) ? 'directed' : null,
        weighted: /\bweighted\b/.test(text),
        nonNegative: /non-negative weights/.test(text),
        bipartite: /\bbipartite\b/.test(text),
        start: /\b(start|source) node\b/.test(text),
        goal: /\b(goal|sink) node\b/.test(text),
      }
      if (JSON.stringify(parsed) !== JSON.stringify(declared)) mismatches.push(`${a.id}: ${text}`)
    }
    expect(mismatches).toEqual([])
  })

  it('matches what the registry really declares for algorithms that are looser than the textbook', () => {
    expect(describeNeeds(registered('johnson'))).toBe('A weighted graph.')
    expect(describeNeeds(registered('pagerank'))).toBe('Any graph.')
    expect(describeNeeds(registered('held-karp'))).toBe('Any graph.')
    expect(describeNeeds(registered('hopcroft-karp'))).toBe('A bipartite graph.')
    expect(describeNeeds(registered('prim'))).toBe('An undirected graph; a start node.')
    expect(describeNeeds(registered('astar'))).toBe(
      'A weighted graph with non-negative weights; a start node and a goal node.',
    )
    expect(describeNeeds(registered('ford-fulkerson'))).toBe(
      'A directed, weighted graph with non-negative weights; a source node and a sink node.',
    )
  })
})

describe('ALGORITHM_INFO', () => {
  it('has an entry for every registered algorithm', () => {
    const missing = ALGORITHM_REGISTRY.filter((a) => ALGORITHM_INFO[a.id] === undefined).map((a) => a.id)
    expect(missing).toEqual([])
  })

  it('has no entry for an id that is not registered', () => {
    const ids = new Set(ALGORITHM_REGISTRY.map((a) => a.id))
    const extra = Object.keys(ALGORITHM_INFO).filter((id) => !ids.has(id))
    expect(extra).toEqual([])
  })

  it('writes the summary, and the note when there is one, as a single sentence ending in a full stop', () => {
    const bad: string[] = []
    const check = (label: string, text: string) => {
      if (text.trim() === '' || text.includes('\n') || !text.endsWith('.')) bad.push(label)
    }
    for (const [id, info] of Object.entries(ALGORITHM_INFO)) {
      check(`${id}.summary`, info.summary)
      if (info.note !== undefined) check(`${id}.note`, info.note)
    }
    expect(bad).toEqual([])
  })

  it('keeps every text ASCII-only', () => {
    const bad: string[] = []
    for (const [id, info] of Object.entries(ALGORITHM_INFO)) {
      for (const [field, text] of Object.entries(info)) {
        if (typeof text !== 'string' || !/^[\x20-\x7E]+$/.test(text)) bad.push(`${id}.${field}`)
      }
    }
    expect(bad).toEqual([])
  })
})

describe('complexity and the assembled view', () => {
  it('looks up complexity by id and returns null for an id with no row', () => {
    expect(complexityOf('bfs')).toEqual({ time: 'O(V + E)', space: 'O(V)' })
    expect(complexityOf('no-such-algorithm')).toBeNull()
  })

  it('lists exactly the registered algorithms that have no BIG_O row', () => {
    // Every registered algorithm has a row now. An algorithm added without one has to be listed here on purpose.
    const knownMissing: string[] = []
    const missing = ALGORITHM_REGISTRY.filter((a) => BIG_O[a.id] === undefined).map((a) => a.id)
    expect(missing).toEqual(knownMissing)
  })

  it('assembles the view for an algorithm that has everything', () => {
    const a = registered('dijkstra')
    const v = describeAlgorithm(a)
    expect(v.id).toBe('dijkstra')
    expect(v.name).toBe(a.name)
    expect(v.family).toBe('Shortest Path')
    expect(v.summary).toBe(ALGORITHM_INFO['dijkstra']?.summary)
    expect(v.summary).not.toBe('')
    expect(v.needs).toBe('A weighted graph with non-negative weights; a start node.')
    expect(v.note).toBeNull()
    expect(v.time).toBe('O((V + E) log V)')
    expect(v.space).toBe('O(V)')
  })

  it('shows "not listed" for an algorithm with no BIG_O row, and keeps the rest', () => {
    // Every registered algorithm has a row now, so use an id that has none.
    const v = describeAlgorithm({ ...registered('bfs'), id: 'no-such-algorithm' })
    expect(v.time).toBe(NOT_LISTED)
    expect(v.space).toBe(NOT_LISTED)
    expect(v.needs).toBe('Any graph; a start node.')
    expect(v.summary).toBe('')
  })
})

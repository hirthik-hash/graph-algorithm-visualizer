import { describe, expect, it } from 'vitest'
import { ALGORITHM_REGISTRY } from '../algorithms/registry'
import { describeAlgorithm } from './algorithmInfo'
import type { AlgorithmView } from './algorithmInfo'
import { normalizeSearchText, searchAlgorithms } from './algorithmSearch'

function view(over: Partial<AlgorithmView>): AlgorithmView {
  return {
    id: 'x',
    name: 'X',
    family: 'Group',
    summary: 'Does a thing.',
    needs: 'Any graph.',
    note: null,
    time: 'O(1)',
    space: 'O(1)',
    ...over,
  }
}

const ids = (rows: AlgorithmView[]) => rows.map((r) => r.id)

describe('normalizeSearchText', () => {
  it('lowercases, drops apostrophes, turns other punctuation into single spaces and trims', () => {
    expect(normalizeSearchText("  Kruskal's  Bellman-Ford! ")).toBe('kruskals bellman ford')
    expect(normalizeSearchText('O(V + E)')).toBe('o v e')
  })
})

describe('searchAlgorithms on made-up rows', () => {
  it('returns a copy of every row, in order, for a blank query', () => {
    const rows = [view({ id: 'a' }), view({ id: 'b' }), view({ id: 'c' })]
    for (const query of ['', '   ', '-- !!']) {
      const result = searchAlgorithms(rows, query)
      expect(ids(result)).toEqual(['a', 'b', 'c'])
      expect(result).not.toBe(rows)
    }
  })

  it('searches the id, name, family, summary, needs and note', () => {
    const rows = [
      view({ id: 'v1-zebra' }),
      view({ id: 'v2', name: 'Otter walk' }),
      view({ id: 'v3', family: 'Koala Trees' }),
      view({ id: 'v4', summary: 'Chases a lemur.' }),
      view({ id: 'v5', needs: 'A panda graph.' }),
      view({ id: 'v6', note: 'Beware the sloth.' }),
    ]
    expect(ids(searchAlgorithms(rows, 'zebra'))).toEqual(['v1-zebra'])
    expect(ids(searchAlgorithms(rows, 'otter'))).toEqual(['v2'])
    expect(ids(searchAlgorithms(rows, 'koala'))).toEqual(['v3'])
    expect(ids(searchAlgorithms(rows, 'lemur'))).toEqual(['v4'])
    expect(ids(searchAlgorithms(rows, 'panda'))).toEqual(['v5'])
    expect(ids(searchAlgorithms(rows, 'sloth'))).toEqual(['v6'])
  })

  it('requires every word of the query to match, in any field', () => {
    const rows = [
      view({ id: 'a', name: 'Alpha one', summary: 'Mentions beta.' }),
      view({ id: 'b', name: 'Alpha two' }),
      view({ id: 'c', summary: 'Only beta here.' }),
    ]
    expect(ids(searchAlgorithms(rows, 'alpha beta'))).toEqual(['a'])
  })

  it('ranks name above family above text, and keeps the given order for equal scores', () => {
    const rows = [
      view({ id: 't', name: 'Text hit', summary: 'Builds a tree.' }),
      view({ id: 'f', name: 'Family hit', family: 'Spanning Tree' }),
      view({ id: 'n1', name: 'Tree walker' }),
      view({ id: 'n2', name: 'Another tree' }),
    ]
    expect(ids(searchAlgorithms(rows, 'tree'))).toEqual(['n1', 'n2', 'f', 't'])
  })

  it('ignores case and punctuation in both the query and the row', () => {
    const rows = [view({ id: 'bf', name: 'Bellman-Ford' }), view({ id: 'kr', name: "Kruskal's" }), view({ id: 'zz', name: 'Other' })]
    expect(ids(searchAlgorithms(rows, 'BELLMAN-ford'))).toEqual(['bf'])
    expect(ids(searchAlgorithms(rows, 'kruskals'))).toEqual(['kr'])
    expect(ids(searchAlgorithms(rows, 'KRUSKAL'))).toEqual(['kr'])
  })

  it('returns an empty list when nothing matches', () => {
    expect(searchAlgorithms([view({ id: 'a' }), view({ id: 'b' })], 'nothing like this')).toEqual([])
  })

  it('does not change the rows it was given', () => {
    const rows = [view({ id: 't', summary: 'Builds a tree.' }), view({ id: 'n', name: 'Tree walker' })]
    const before = ids(rows)
    searchAlgorithms(rows, 'tree')
    expect(ids(rows)).toEqual(before)
  })
})

describe('searchAlgorithms on the registered algorithms', () => {
  const all = ALGORITHM_REGISTRY.map((a) => describeAlgorithm(a))

  it('lists every registered algorithm, in registry order, for a blank query', () => {
    expect(ids(searchAlgorithms(all, ''))).toEqual(ALGORITHM_REGISTRY.map((a) => a.id))
  })

  it('finds every registered algorithm by its own id, whatever its name is', () => {
    const notFound = ALGORITHM_REGISTRY.filter((a) => !ids(searchAlgorithms(all, a.id)).includes(a.id)).map((a) => a.id)
    expect(notFound).toEqual([])
  })

  it('puts the algorithm that was named first, with a space or a hyphen', () => {
    expect(searchAlgorithms(all, 'dinic')[0]?.id).toBe('dinic')
    expect(searchAlgorithms(all, 'bellman ford')[0]?.id).toBe('bellman-ford')
    expect(searchAlgorithms(all, 'bellman-ford')[0]?.id).toBe('bellman-ford')
  })

  it('finds the network flow algorithms by their family', () => {
    expect(ids(searchAlgorithms(all, 'flow')).sort()).toEqual(['dinic', 'edmonds-karp', 'ford-fulkerson'])
  })
})

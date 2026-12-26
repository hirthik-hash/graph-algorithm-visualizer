import { beforeEach, describe, expect, it } from 'vitest'
import { buildExample } from '../engine/exampleGraphs'
import { createGraph } from '../model/graph'
import { buildShareUrl } from '../model/urlShare'
import { useGraphStore } from './graphStore'
import { SAVE_KEY, parseSavedGraph, startGraphPersistence } from './startupGraph'

const mine = buildExample('weighted-connected').graph
const theirs = buildExample('euler').graph

function memory(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[SAVE_KEY, initial]])
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

beforeEach(() => useGraphStore.setState({ graph: createGraph(), history: [], future: [], notice: null }))

describe('the graph the page opens with', () => {
  it('restores the saved graph without an undo step, and saves later changes', () => {
    const storage = memory(JSON.stringify(mine))
    const stop = startGraphPersistence('http://app/', storage, () => undefined)
    expect(useGraphStore.getState().graph).toEqual(mine)
    expect(useGraphStore.getState().history).toEqual([])
    useGraphStore.getState().replaceGraph(theirs)
    expect(parseSavedGraph(storage.getItem(SAVE_KEY))).toEqual(theirs)
    stop()
  })

  it('lets a share link win, keeps your own graph one undo away, and clears the link', () => {
    let cleared = 0
    const storage = memory(JSON.stringify(mine))
    const stop = startGraphPersistence(buildShareUrl(theirs, 'http://app/'), storage, () => cleared++)
    expect(useGraphStore.getState().graph.edges).toHaveLength(theirs.edges.length)
    expect(parseSavedGraph(storage.getItem(SAVE_KEY))?.edges).toHaveLength(theirs.edges.length)
    expect(cleared).toBe(1)
    useGraphStore.getState().undo()
    expect(useGraphStore.getState().graph).toEqual(mine)
    stop()
  })

  it('ignores saved text that is damaged', () => {
    const broken = JSON.stringify({ ...mine, edges: [{ id: 'e1', source: 'A', target: 'Q', weight: 1 }] })
    for (const text of ['nonsense', '{"schemaVersion":2}', '{}', broken]) expect(parseSavedGraph(text)).toBeNull()
    const stop = startGraphPersistence('http://app/', memory('nonsense'), () => undefined)
    expect(useGraphStore.getState().graph.nodes).toEqual([])
    stop()
  })
})

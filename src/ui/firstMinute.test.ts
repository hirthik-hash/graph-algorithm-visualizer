import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { getAlgorithmById } from '../algorithms/registry'
import { buildExample } from '../engine/exampleGraphs'
import EmptyCanvasView from './EmptyCanvasView'
import { useGraphStore } from './graphStore'
import { usePlaybackStore } from './playbackStore'
import { tryDijkstra } from './tryDijkstra'

beforeEach(() => {
  usePlaybackStore.getState().selectAlgorithm(null)
  usePlaybackStore.getState().setStartNode(null)
  usePlaybackStore.getState().setGoalNode(null)
})

describe('the first minute', () => {
  it('ignores a start or goal node left over from an earlier graph', () => {
    useGraphStore.getState().replaceGraph(buildExample('connected').graph)
    const playback = usePlaybackStore.getState()
    playback.selectAlgorithm(getAlgorithmById('bidirectional-search') ?? null)
    playback.setStartNode('Z')
    playback.setGoalNode('Y')
    usePlaybackStore.getState().run()
    const after = usePlaybackStore.getState()
    expect(after.problems).toEqual([])
    expect([after.startNodeId, after.goalNodeId]).toEqual(['A', 'H'])
  })

  it('"Try Dijkstra" leaves a graph, an algorithm and nothing else to do before Play', () => {
    // C exists in the example too, so only an explicit reset makes the run start at A.
    usePlaybackStore.getState().setStartNode('C')
    tryDijkstra()
    expect(usePlaybackStore.getState().startNodeId).toBeNull()
    expect(useGraphStore.getState().graph).toEqual(buildExample('weighted-connected').graph)
    expect(usePlaybackStore.getState().algorithm?.id).toBe('dijkstra')
    usePlaybackStore.getState().run()
    expect(usePlaybackStore.getState().problems).toEqual([])
    expect(usePlaybackStore.getState().engine).not.toBeNull()
  })

  it('offers "Try Dijkstra" on the empty canvas only while no algorithm is chosen', () => {
    const render = (id: string | null) =>
      renderToStaticMarkup(
        createElement(EmptyCanvasView, {
          algorithm: id === null ? null : (getAlgorithmById(id) ?? null),
          onGenerate: () => undefined,
          onTryDijkstra: () => undefined,
        }),
      )
    expect(render(null)).toContain('Try Dijkstra')
    expect(render('dinic')).not.toContain('Try Dijkstra')
  })
})

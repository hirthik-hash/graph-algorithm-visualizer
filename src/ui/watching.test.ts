import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getAlgorithmById } from '../algorithms/registry'
import type { AlgorithmEvent } from '../engine/events'
import { buildExample } from '../engine/exampleGraphs'
import EventLog from './EventLog'
import StepNowView from './StepNowView'
import { useGraphStore } from './graphStore'
import { nextKeyPosition, skipToKeyStep } from './keyStep'
import { usePlaybackStore } from './playbackStore'
import { legendFor } from './stepLegend'

const events = [
  { type: 'enqueue', nodeId: 'A', structure: 'queue' },
  { type: 'visit_node', nodeId: 'A' },
  { type: 'mark_visited', nodeId: 'A' },
  { type: 'dequeue', nodeId: 'B', structure: 'queue' },
  { type: 'finish', result: {} },
] as AlgorithmEvent[]

const labelOf = (id: string) => id
const items = (html: string) => (html.match(/<li/g) ?? []).length

describe('watching a run', () => {
  it('jumps to just after the next step that changes a result', () => {
    expect(nextKeyPosition(events, 0)).toBe(3)
    expect(nextKeyPosition(events, 3)).toBe(5)
    expect(nextKeyPosition(events, 5)).toBe(5)
    expect(nextKeyPosition(events.slice(0, 2), 0)).toBe(2)
  })

  it('the button starts the run and moves to the first key step', () => {
    const bfs = getAlgorithmById('bfs')
    if (bfs === undefined) throw new Error('no bfs')
    useGraphStore.getState().replaceGraph(buildExample('connected').graph)
    usePlaybackStore.getState().selectAlgorithm({ ...bfs, run: () => events })
    skipToKeyStep()
    expect(usePlaybackStore.getState().engine?.position).toBe(3)
    skipToKeyStep()
    expect(usePlaybackStore.getState().engine?.position).toBe(5)
    usePlaybackStore.getState().selectAlgorithm(null)
  })

  it('keys only the colours a run uses, adding "Full" when an edge fills', () => {
    expect(legendFor(events).map((e) => e.kind)).toEqual(['active', 'frontier', 'visited'])
    const flow = [{ type: 'flow_update', flow: 4, capacity: 4 }] as AlgorithmEvent[]
    expect(legendFor(flow).map((e) => e.label)).toEqual(['Carrying flow', 'Full'])
    const partly = [{ type: 'flow_update', flow: 1, capacity: 4 }] as AlgorithmEvent[]
    expect(legendFor(partly).map((e) => e.label)).toEqual(['Carrying flow'])
  })

  it('shows the sentence and the key under the canvas once there is a run, and nothing before', () => {
    const render = (list: AlgorithmEvent[]) =>
      renderToStaticMarkup(createElement(StepNowView, { events: list, position: 0, labelOf }))
    expect(render([])).toBe('')
    expect(render(events)).toContain('Press Step or Play to begin.')
    expect(items(render(events))).toBe(3)
  })

  it('lists only the steps reached so far', () => {
    const html = renderToStaticMarkup(createElement(EventLog, { events, position: 2, labelOf }))
    expect(items(html)).toBe(2)
    expect(html).toContain('Show all steps')
  })
})

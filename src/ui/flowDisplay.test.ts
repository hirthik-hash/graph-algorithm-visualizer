import { describe, expect, it } from 'vitest'
import { edmondsKarpAlgorithm } from '../algorithms/edmondsKarp'
import { computeHighlights } from '../engine/highlights'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { flowEdgeState, flowLabel } from './flowDisplay'

function network(nodeIds: string[], edges: [string, string, number][]): Graph {
  return {
    ...createGraph({ directed: true, weighted: true }),
    nodes: nodeIds.map((id) => ({ id })),
    edges: edges.map(([source, target, weight], i) => ({ id: `e${i + 1}`, source, target, weight })),
  }
}

describe('flow display helpers', () => {
  it('labels a touched edge as flow/capacity, and leaves an untouched edge to show its plain weight', () => {
    expect(flowLabel(undefined)).toBeUndefined()
    expect(flowLabel({ flow: 2, capacity: 3 })).toBe('2/3')
    expect(flowLabel({ flow: 0, capacity: 5 })).toBe('0/5')
    expect(flowLabel({ flow: 1.5, capacity: 4 })).toBe('1.50/4')
  })

  it('classifies an edge as saturated when full, flowing when partly used, and plain otherwise', () => {
    expect(flowEdgeState(undefined)).toBe('none')
    expect(flowEdgeState({ flow: 0, capacity: 5 })).toBe('none') // pushed and pulled back, or never used
    expect(flowEdgeState({ flow: 2, capacity: 5 })).toBe('flowing')
    expect(flowEdgeState({ flow: 5, capacity: 5 })).toBe('saturated')
  })

  it("matches a real run: every touched edge shows its final flow, untouched edges stay plain", () => {
    const g = network(['S', 'A', 'B', 'T'], [
      ['S', 'A', 3], // e1
      ['A', 'T', 2], // e2
      ['S', 'B', 2], // e3
      ['B', 'T', 2], // e4
      ['A', 'B', 0], // e5: zero capacity, never used
    ])
    const events = edmondsKarpAlgorithm.run(g, { startNodeId: 'S', goalNodeId: 'T' })
    const last = events[events.length - 1]
    if (last.type !== 'finish') throw new Error('no finish')
    const flows = (last.result as unknown as { flows: Record<string, number> }).flows
    const { edgeFlows } = computeHighlights(events)
    for (const edge of g.edges) {
      const touched = edgeFlows.get(edge.id)
      if (touched === undefined) {
        expect(flows[edge.id]).toBe(0) // an edge the run never changed carries no flow
        expect(flowLabel(touched)).toBeUndefined()
      } else {
        expect(flowLabel(touched)).toBe(`${flows[edge.id]}/${edge.weight}`)
      }
    }
    expect(flowLabel(edgeFlows.get('e1'))).toBe('2/3')
    expect(flowEdgeState(edgeFlows.get('e1'))).toBe('flowing')
    expect(flowEdgeState(edgeFlows.get('e2'))).toBe('saturated')
  })

  it('draws every edge of the minimum cut as saturated once the run has finished', () => {
    const g = network(['S', 'A', 'B', 'T'], [
      ['S', 'A', 4],
      ['S', 'B', 3],
      ['A', 'T', 2],
      ['B', 'T', 5],
      ['A', 'B', 1],
    ])
    const events = edmondsKarpAlgorithm.run(g, { startNodeId: 'S', goalNodeId: 'T' })
    const h = computeHighlights(events)
    expect(h.cutEdges.size).toBeGreaterThan(0)
    for (const id of h.cutEdges) expect(flowEdgeState(h.edgeFlows.get(id))).toBe('saturated')
  })
})

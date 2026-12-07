import { describe, expect, it } from 'vitest'
import { heldKarpAlgorithm } from '../algorithms/heldKarp'
import { createGraph } from '../model/graph'
import type { Algorithm } from './algorithm'
import type { Graph } from '../model/graph'
import { algorithmScaleWarning } from './scaleWarnings'

const graphWithNodes = (count: number): Graph => ({
  ...createGraph(),
  nodes: Array.from({ length: count }, (_, i) => ({ id: `n${i}` })),
})

const finishReason = (graph: Graph): unknown => {
  const last = heldKarpAlgorithm.run(graph).slice(-1)[0]
  return last.type === 'finish' ? last.result.reason : undefined
}

// The scale-warning rules look algorithms up by id only, so these stand-ins keep this file independent of the other algorithms.
const standIn = (id: string): Algorithm => ({ id, name: id, category: 'traversal', requirements: {}, run: () => [] })

describe('Held-Karp scale warning', () => {
  it('stays quiet up to 16 nodes, the most the search accepts', () => {
    expect(algorithmScaleWarning(graphWithNodes(0), heldKarpAlgorithm)).toBeNull()
    expect(algorithmScaleWarning(graphWithNodes(16), heldKarpAlgorithm)).toBeNull()
  })

  it('warns from 17 nodes, naming the size and the limit', () => {
    const warning = algorithmScaleWarning(graphWithNodes(17), heldKarpAlgorithm)
    expect(warning).not.toBeNull()
    expect(warning).toContain('accepts at most 16 nodes')
    expect(warning).toContain('This graph has 17 nodes')
    expect(algorithmScaleWarning(graphWithNodes(40), heldKarpAlgorithm)).toContain('This graph has 40 nodes')
  })

  it('agrees with the algorithm: the warning starts exactly where the search refuses', () => {
    expect(finishReason(graphWithNodes(16))).not.toContain('more than') // 16 nodes: it runs (and finds no tour in a graph without edges)
    expect(finishReason(graphWithNodes(17))).toContain('more than the 16')
    expect(algorithmScaleWarning(graphWithNodes(16), heldKarpAlgorithm)).toBeNull()
    expect(algorithmScaleWarning(graphWithNodes(17), heldKarpAlgorithm)).not.toBeNull()
  })

  it('leaves the other rules alone: exact coloring still warns above 40 nodes only, and other algorithms never warn about size here', () => {
    expect(algorithmScaleWarning(graphWithNodes(40), standIn('exact-coloring'))).toBeNull()
    expect(algorithmScaleWarning(graphWithNodes(41), standIn('exact-coloring'))).toContain('At 41 nodes')
    expect(algorithmScaleWarning(graphWithNodes(200), standIn('greedy-coloring'))).toBeNull()
    expect(algorithmScaleWarning(graphWithNodes(51), standIn('floyd-warshall'))).toContain('Floyd-Warshall stores a full 51')
  })
})

import { describe, expect, it } from 'vitest'
import { exactColoringAlgorithm } from '../algorithms/exactColoring'
import { floydWarshallAlgorithm } from '../algorithms/floydWarshall'
import { greedyColoringAlgorithm } from '../algorithms/greedyColoring'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { algorithmScaleWarning } from './scaleWarnings'

const graphWithNodes = (count: number): Graph => ({
  ...createGraph(),
  nodes: Array.from({ length: count }, (_, i) => ({ id: `n${i}` })),
})

describe('exact coloring scale warning', () => {
  it('stays quiet up to 40 nodes, where the search proved its answer in every random trial measured', () => {
    expect(algorithmScaleWarning(graphWithNodes(0), exactColoringAlgorithm)).toBeNull()
    expect(algorithmScaleWarning(graphWithNodes(40), exactColoringAlgorithm)).toBeNull()
  })

  it('warns from 41 nodes, naming the size and saying the result may not be proven to use the fewest colors', () => {
    const warning = algorithmScaleWarning(graphWithNodes(41), exactColoringAlgorithm)
    expect(warning).not.toBeNull()
    expect(warning).toContain('At 41 nodes')
    expect(warning).toContain('20,000')
    expect(warning).toContain('not proven to be the fewest')
    expect(algorithmScaleWarning(graphWithNodes(200), exactColoringAlgorithm)).toContain('At 200 nodes')
  })

  it('only warns for exact coloring: the greedy algorithm stays quiet on a very large graph', () => {
    expect(algorithmScaleWarning(graphWithNodes(200), greedyColoringAlgorithm)).toBeNull()
  })

  it('leaves the Floyd-Warshall rule exactly as it was', () => {
    expect(algorithmScaleWarning(graphWithNodes(50), floydWarshallAlgorithm)).toBeNull()
    const warning = algorithmScaleWarning(graphWithNodes(51), floydWarshallAlgorithm)
    expect(warning).toContain('Floyd-Warshall stores a full 51')
    expect(warning).not.toContain('Exact coloring')
  })
})

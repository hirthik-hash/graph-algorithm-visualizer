import { describe, expect, it } from 'vitest'
import { ALGORITHM_REGISTRY } from '../algorithms/registry'
import { CATEGORY_LABEL, CATEGORY_ORDER, endpointLabels, pickerOptionLabel } from './pickerLabels'

describe('algorithm picker labels', () => {
  it('lists every category exactly once, each with a label, so no group can silently go missing', () => {
    expect(new Set(CATEGORY_ORDER).size).toBe(CATEGORY_ORDER.length)
    expect([...CATEGORY_ORDER].sort()).toEqual(Object.keys(CATEGORY_LABEL).sort())
    for (const category of CATEGORY_ORDER) expect(CATEGORY_LABEL[category].length).toBeGreaterThan(0)
  })

  it('has a group for every registered algorithm (a category left out of the order would hide its algorithms)', () => {
    for (const algorithm of ALGORITHM_REGISTRY) {
      expect(CATEGORY_ORDER, `${algorithm.name} is in the "${algorithm.category}" category`).toContain(algorithm.category)
    }
  })

  it('calls the node selectors Source and Sink for the flow algorithms only, and Start and Goal for everything else', () => {
    expect(endpointLabels(null)).toEqual({ start: 'Start', goal: 'Goal' })
    for (const algorithm of ALGORITHM_REGISTRY) {
      expect(endpointLabels(algorithm)).toEqual(algorithm.category === 'flow' ? { start: 'Source', goal: 'Sink' } : { start: 'Start', goal: 'Goal' })
    }
    expect(ALGORITHM_REGISTRY.filter((a) => endpointLabels(a).start === 'Source').length).toBeGreaterThanOrEqual(3)
  })

  it('words a picker entry as its name, with only the first unmet requirement after a dash when it cannot run', () => {
    expect(pickerOptionLabel('Dijkstra', [])).toBe('Dijkstra')
    expect(pickerOptionLabel('Hopcroft-Karp', ['Requires a bipartite graph.'])).toBe('Hopcroft-Karp \u2014 Requires a bipartite graph.')
    expect(pickerOptionLabel('Dinic', ['Requires a directed graph.', 'Requires a weighted graph.'])).toBe('Dinic \u2014 Requires a directed graph.')
  })
})

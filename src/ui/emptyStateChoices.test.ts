import { describe, expect, it } from 'vitest'
import { emptyStateActions } from './emptyStateChoices'

describe('emptyStateActions', () => {
  it('offers a graph for the chosen algorithm first and a random graph second, or only a random graph', () => {
    expect(emptyStateActions(null)).toEqual([{ shape: 'random', label: 'Generate a random graph' }])
    expect(emptyStateActions({ id: 'dinic', name: 'Dinic' })).toEqual([
      { shape: 'algorithm', label: 'Generate a graph for Dinic' },
      { shape: 'random', label: 'Generate a random graph' },
    ])
    // An algorithm with no graph recipe gets no algorithm button.
    expect(emptyStateActions({ id: 'no-such-algorithm', name: 'Nothing' })).toEqual([
      { shape: 'random', label: 'Generate a random graph' },
    ])
  })
})

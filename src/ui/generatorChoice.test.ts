import { describe, expect, it } from 'vitest'
import { RECIPE_SUMMARY, generateGraphFor } from '../engine/algorithmGraphs'
import { generateGraph } from '../model/generator'
import { algorithmModeHint, effectiveShape, generateForChoice } from './generatorChoice'

describe('effectiveShape', () => {
  it('follows the chosen algorithm until a shape is picked by hand, and never uses "algorithm" without one', () => {
    expect(effectiveShape(null, null)).toBe('random')
    expect(effectiveShape(null, 'dinic')).toBe('algorithm')
    expect(effectiveShape(null, 'no-such-algorithm')).toBe('random')
    expect(effectiveShape('dense', 'dinic')).toBe('dense')
    expect(effectiveShape('dense', null)).toBe('dense')
    expect(effectiveShape('algorithm', 'dinic')).toBe('algorithm')
    expect(effectiveShape('algorithm', null)).toBe('random')
    expect(effectiveShape('algorithm', 'no-such-algorithm')).toBe('random')
  })
})

describe('algorithmModeHint', () => {
  it('says what will be built and the node range, and is null for an algorithm with no recipe', () => {
    const hint = algorithmModeHint('dinic', 'Dinic')
    expect(hint).toContain(RECIPE_SUMMARY.flow)
    expect(hint).toContain('set for Dinic')
    expect(hint).toContain('3 to 12 nodes')
    expect(algorithmModeHint('held-karp', 'Held-Karp')).toContain('3 to 8 nodes')
    expect(algorithmModeHint('no-such-algorithm', 'Nothing')).toBeNull()
  })
})

describe('generateForChoice', () => {
  const options = { nodeCount: 9, directed: true, weighted: true, seed: 3 }

  it('builds a plain shape, or the algorithm graph, or a random graph when no algorithm is chosen', () => {
    expect(generateForChoice('dense', null, options)).toEqual(generateGraph({ shape: 'dense', ...options }))
    expect(generateForChoice('dense', { id: 'dinic' }, options)).toEqual(generateGraph({ shape: 'dense', ...options }))
    const forDinic = generateForChoice('algorithm', { id: 'dinic' }, options)
    expect(forDinic).toEqual(generateGraphFor({ id: 'dinic' }, { nodeCount: 9, seed: 3 }))
    expect(forDinic).not.toEqual(generateGraph({ shape: 'random', ...options }))
    expect(generateForChoice('algorithm', null, options)).toEqual(generateGraph({ shape: 'random', ...options }))
  })
})

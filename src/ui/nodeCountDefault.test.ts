import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import GeneratorForm from './GeneratorForm'
import { EMPTY_STATE_NODE_COUNT } from './emptyStateChoices'
import { DEFAULT_NODE_COUNT } from './generatorChoice'

describe('the default node count', () => {
  it('is 6 in the generator field and for the empty-canvas buttons', () => {
    const html = renderToStaticMarkup(createElement(GeneratorForm, { algorithm: null, onGenerate: () => undefined }))
    expect(DEFAULT_NODE_COUNT).toBe(6)
    expect(EMPTY_STATE_NODE_COUNT).toBe(6)
    expect(/<input[^>]*type="number"[^>]*>/.exec(html)?.[0]).toContain('value="6"')
  })
})
